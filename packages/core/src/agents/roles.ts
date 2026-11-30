import type { Effort } from "../ports/model.js";
import type { RunContext, ModelRole } from "./context.js";
import { runAgent } from "./loop.js";
import { boardTools, leanTools, noteTool } from "./tools.js";

export type RoleId = "prover" | "scout" | "splitter" | "helpers" | "lead" | "checker" | "gate";
export type NodeOutcome = "ok" | "failed";

export interface NodeConfig {
  id: string;
  role: RoleId;
  model: ModelRole;
  maxTurns?: number | undefined;
  /** Helpers only: how many subgoals are worked on at once. */
  parallel?: number | undefined;
  effort?: Effort | undefined;
}

function problemBrief(ctx: RunContext): string {
  const { pack, statement } = ctx.inputs;
  const banned = ctx.banned.length ? ctx.banned.map((name) => `- ${name}`).join("\n") : "- (none)";
  const notes = ctx.notes.length ? `\n\nTeam notes so far:\n${ctx.notes.map((n) => `- ${n}`).join("\n")}` : "";
  return [
    `Problem: ${pack.title}`,
    `Plain-words claim: ${pack.claimPlain}`,
    `Theorem to prove: ${pack.lean.theoremName}`,
    "",
    "Statement file (Lean 4 + Mathlib), exactly as it must stay apart from the proof:",
    "```lean",
    statement.trim(),
    "```",
    "",
    "Banned lemmas (the no-shortcut rule; using any of them, directly or by name, is rejected):",
    banned,
  ].join("\n") + notes;
}

const RULES = [
  "You are part of a team that writes machine-checked Lean 4 proofs with Mathlib.",
  "Lean is the only judge: never claim success unless a tool result says so.",
  "Never use sorry, admit, axiom, native_decide or any banned lemma.",
  "Prefer small, robust steps (simp, ring, omega, linarith, induction) and check them with lean_scratch before relying on them.",
  "Keep messages short; put work into tool calls.",
].join("\n");

type Handler = (ctx: RunContext, node: NodeConfig, agentId: string) => Promise<NodeOutcome>;

const prover: Handler = async (ctx, node, agentId) => {
  const previous = ctx.lastVerdict && ctx.lastVerdict.status !== "accepted"
    ? `\n\nThe previous attempt was rejected:\n${ctx.lastVerdict.summary}\n${ctx.lastVerdict.diagnostics.map((d) => d.message).join("\n")}\nPrevious file:\n\`\`\`lean\n${ctx.candidate ?? ""}\n\`\`\``
    : "";
  await runAgent(ctx, {
    agentId,
    binding: ctx.inputs.models[node.model],
    system: RULES,
    task: `${problemBrief(ctx)}${previous}\n\nProve the theorem. Explore with lean_scratch, then call lean_submit with the complete file. Stop once the verdict is accepted.`,
    tools: leanTools(ctx),
    maxTurns: node.maxTurns ?? 16,
    ...(node.effort ? { effort: node.effort } : {}),
    isDone: () => ctx.lastVerdict?.status === "accepted",
  });
  return ctx.lastVerdict?.status === "accepted" ? "ok" : "failed";
};

const scout: Handler = async (ctx, node, agentId) => {
  await runAgent(ctx, {
    agentId,
    binding: ctx.inputs.models[node.model],
    system: RULES,
    task: `${problemBrief(ctx)}\n\nYou are the scout. Find the exact Mathlib lemma names and tactics the team will need (use #check and exact? in lean_scratch). Do not prove the theorem. Post 1 to 3 short notes with post_note, then stop.`,
    tools: [...leanTools(ctx).filter((t) => t.name === "lean_scratch"), noteTool(ctx)],
    maxTurns: node.maxTurns ?? 6,
    ...(node.effort ? { effort: node.effort } : {}),
  });
  return "ok";
};

const splitter: Handler = async (ctx, node, agentId) => {
  await runAgent(ctx, {
    agentId,
    binding: ctx.inputs.models[node.model],
    system: RULES,
    task: `${problemBrief(ctx)}\n\nYou are the splitter. Break the theorem into 2 to 4 independent lemmas that together make the main proof short. Each lemma must be a real step (not the theorem restated) and must not use banned lemmas. Add each with board_add (signature ending in := by sorry). Then stop.`,
    tools: [...leanTools(ctx).filter((t) => t.name === "lean_scratch"), ...boardTools(ctx, agentId, ["read", "add"])],
    maxTurns: node.maxTurns ?? 8,
    ...(node.effort ? { effort: node.effort } : {}),
  });
  return ctx.board.open().length > 0 ? "ok" : "failed";
};

const helpers: Handler = async (ctx, node, agentId) => {
  const queue = ctx.board.open();
  const width = Math.max(1, node.parallel ?? 3);
  let index = 0;
  const worker = async (slot: number) => {
    while (index < queue.length) {
      const item = queue[index++];
      if (!item) return;
      const helperId = `${agentId}-${slot}-${item.id}`;
      await runAgent(ctx, {
        agentId: helperId,
        binding: ctx.inputs.models[node.model],
        system: RULES,
        task: `${problemBrief(ctx)}\n\nYou are a helper. Take subgoal ${item.id} with board_take, prove it, and send the full lemma (signature + proof) with board_done. If it is false or hopeless, use board_dead with the reason.\n\nSubgoal ${item.id}: ${item.title}\n\`\`\`lean\n${item.lemma}\n\`\`\``,
        tools: [...leanTools(ctx).filter((t) => t.name === "lean_scratch"), ...boardTools(ctx, helperId, ["read", "take", "done", "dead"])],
        maxTurns: node.maxTurns ?? 12,
        ...(node.effort ? { effort: node.effort } : {}),
        isDone: () => {
          const status = ctx.board.get(item.id)?.status;
          return status === "done" || status === "dead";
        },
      }).finally(() => ctx.board.release(item.id));
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, queue.length) }, (_, slot) => worker(slot + 1)));
  return ctx.board.list().every((item) => item.status === "done") ? "ok" : "failed";
};

const lead: Handler = async (ctx, node, agentId) => {
  const bundle = ctx.board.bundle();
  const previous = ctx.lastVerdict && ctx.lastVerdict.status !== "accepted"
    ? `\n\nThe last submission was rejected:\n${ctx.lastVerdict.summary}\n${ctx.lastVerdict.diagnostics.map((d) => d.message).join("\n")}`
    : "";
  await runAgent(ctx, {
    agentId,
    binding: ctx.inputs.models[node.model],
    system: RULES,
    task: `${problemBrief(ctx)}\n\nYou are the lead. Assemble the final proof file: the statement file with the done lemmas below pasted above the main theorem, and the theorem's sorry replaced by a proof that uses them. Finish any dead or missing step yourself. Submit with lean_submit and repair until accepted.\n\nDone lemmas:\n\`\`\`lean\n${bundle || "-- none"}\n\`\`\`${previous}`,
    tools: [...leanTools(ctx), ...boardTools(ctx, agentId, ["read"])],
    maxTurns: node.maxTurns ?? 16,
    ...(node.effort ? { effort: node.effort } : {}),
    isDone: () => ctx.lastVerdict?.status === "accepted",
  });
  return ctx.lastVerdict?.status === "accepted" ? "ok" : "failed";
};

/** Deterministic: re-checks the latest candidate so the run's result never rests on a model's word. */
const checker: Handler = async (ctx) => {
  if (!ctx.candidate) return "failed";
  const verdict = await ctx.inputs.verifier.check({
    problemId: ctx.inputs.pack.id,
    source: ctx.candidate,
    statement: ctx.inputs.statement,
    theoremName: ctx.inputs.pack.lean.theoremName,
    bannedConstants: ctx.banned,
    ...(ctx.inputs.signal ? { signal: ctx.inputs.signal } : {}),
  });
  ctx.lastVerdict = verdict;
  ctx.emit({ type: "verdict", agentId: "checker", verdict, source: ctx.candidate });
  return verdict.status === "accepted" ? "ok" : "failed";
};

const gate: Handler = async (ctx, node) => {
  const humanGate = ctx.inputs.humanGate;
  if (!humanGate) return "ok";
  const gateId = `${node.id}-${ctx.board.list().length}`;
  const question = "Does this split into lemmas make sense?";
  const proposal = ctx.board.list().map((item) => `${item.id} ${item.title}\n${item.lemma}`).join("\n\n");
  ctx.emit({ type: "human_gate_requested", gateId, question, proposal });
  const decision = await humanGate.ask(gateId, question, proposal, ctx.inputs.signal);
  ctx.emit({ type: "human_gate_resolved", gateId, approved: decision.approved, ...(decision.comment ? { comment: decision.comment } : {}) });
  if (!decision.approved) {
    for (const item of ctx.board.open()) ctx.board.dead(item.id, "human", decision.comment ?? "rejected by reviewer");
    if (decision.comment) ctx.notes.push(`Reviewer: ${decision.comment}`);
  }
  return decision.approved ? "ok" : "failed";
};

export const ROLE_HANDLERS: Record<RoleId, Handler> = { prover, scout, splitter, helpers, lead, checker, gate };
