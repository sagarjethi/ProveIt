import { z } from "zod";
import { defineTool, type Tool, type ToolResult } from "../ports/tool.js";
import type { Diagnostic } from "../ports/verifier.js";
import type { RunContext } from "./context.js";

const FORBIDDEN = /\b(sorry|admit|axiom|native_decide|unsafe|implemented_by|extern)\b/;

function formatDiagnostics(diagnostics: Diagnostic[]): string {
  if (diagnostics.length === 0) return "No messages.";
  return diagnostics
    .map((d) => `${d.severity}${d.line !== undefined ? ` (line ${d.line}${d.column !== undefined ? `:${d.column}` : ""})` : ""}: ${d.message}`)
    .join("\n");
}

function errorsOnly(diagnostics: Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((d) => d.severity === "error");
}

/** Runs Lean on the statement file followed by `code`, so lemmas can use the statement's definitions. */
async function compileWithStatement(ctx: RunContext, code: string): Promise<Diagnostic[]> {
  const session = ctx.inputs.session;
  if (!session) throw new Error("No Lean session available");
  return session.diagnostics(`${ctx.inputs.statement}\n\n${code}\n`);
}

const ok = (content: string, data?: unknown): ToolResult => ({ content, isError: false, ...(data !== undefined ? { data } : {}) });
const fail = (content: string): ToolResult => ({ content, isError: true });

export function leanTools(ctx: RunContext): Tool[] {
  const tools: Tool[] = [];

  if (ctx.inputs.session) {
    tools.push(
      defineTool({
        name: "lean_scratch",
        description:
          "Compile a scratch Lean snippet placed after the problem's statement file (Mathlib imported). " +
          "Use #check, example, exact?, apply? to explore lemmas and test tactics. Returns Lean's messages.",
        input: z.object({ code: z.string().min(1).describe("Lean code to compile") }),
        run: async ({ code }) => ok(formatDiagnostics(await compileWithStatement(ctx, code))),
      }),
    );
  }

  tools.push(
    defineTool({
      name: "lean_submit",
      description:
        "Submit a complete proof file for the official verdict. The file must be the statement file with the " +
        "theorem's sorry replaced by a proof; helper lemmas may be added above the theorem. Banned lemmas, sorry " +
        "and extra axioms are rejected. Returns the verdict and Lean's messages.",
      input: z.object({ source: z.string().min(1).describe("The full .lean file") }),
      run: async ({ source }) => {
        const verdict = await ctx.inputs.verifier.check({
          problemId: ctx.inputs.pack.id,
          source,
          statement: ctx.inputs.statement,
          theoremName: ctx.inputs.pack.lean.theoremName,
          bannedConstants: ctx.banned,
          ...(ctx.inputs.signal ? { signal: ctx.inputs.signal } : {}),
        });
        ctx.candidate = source;
        ctx.lastVerdict = verdict;
        ctx.emit({ type: "verdict", agentId: "lean", verdict, source });
        const extra = verdict.usedBannedConstants.length
          ? `\nBanned constants used: ${verdict.usedBannedConstants.join(", ")}`
          : "";
        const text = `Verdict: ${verdict.status}. ${verdict.summary}${extra}\n${formatDiagnostics(verdict.diagnostics)}`;
        return verdict.status === "accepted" ? ok(text, verdict) : fail(text);
      },
    }),
  );
  return tools;
}

export function boardTools(ctx: RunContext, agentId: string, allowed: ReadonlyArray<"read" | "add" | "take" | "done" | "dead">): Tool[] {
  const all: Record<string, Tool> = {
    read: defineTool({
      name: "board_read",
      description: "Read the team board: every subgoal with id, status (open/taken/done/dead), owner and Lean code.",
      input: z.object({}),
      run: async () => ok(JSON.stringify(ctx.board.list(), null, 2)),
    }),
    add: defineTool({
      name: "board_add",
      description:
        "Add one subgoal lemma to the board. `lemma` is a full Lean signature ending in `:= by sorry`, which must " +
        "compile after the statement file. Add 2 to 4 lemmas that together prove the main theorem.",
      input: z.object({ title: z.string().min(1), lemma: z.string().min(1) }),
      run: async ({ title, lemma }) => {
        if (ctx.inputs.session) {
          const errors = errorsOnly(await compileWithStatement(ctx, lemma));
          if (errors.length) return fail(`Lemma statement does not compile:\n${formatDiagnostics(errors)}`);
        }
        const item = ctx.board.add(title, lemma);
        return ok(`Added ${item.id}.`, item);
      },
    }),
    take: defineTool({
      name: "board_take",
      description: "Reserve an open subgoal by id before working on it.",
      input: z.object({ id: z.string() }),
      run: async ({ id }) => ok(JSON.stringify(ctx.board.take(id, agentId))),
    }),
    done: defineTool({
      name: "board_done",
      description:
        "Mark your subgoal done with its complete Lean code (the lemma with a real proof, no sorry). " +
        "The code is compiled first; it is accepted only if it has no errors.",
      input: z.object({ id: z.string(), code: z.string().min(1) }),
      run: async ({ id, code }) => {
        if (FORBIDDEN.test(code)) return fail("Code contains a forbidden token (sorry, admit, axiom, native_decide, ...).");
        if (ctx.inputs.session) {
          const errors = errorsOnly(await compileWithStatement(ctx, code));
          if (errors.length) return fail(`Does not compile:\n${formatDiagnostics(errors)}`);
        }
        return ok(JSON.stringify(ctx.board.done(id, agentId, code)));
      },
    }),
    dead: defineTool({
      name: "board_dead",
      description: "Report that a subgoal is a dead end (false or too hard), with the reason, so nobody repeats it.",
      input: z.object({ id: z.string(), reason: z.string().min(1) }),
      run: async ({ id, reason }) => ok(JSON.stringify(ctx.board.dead(id, agentId, reason))),
    }),
  };
  return allowed.map((key) => all[key]).filter((tool): tool is Tool => tool !== undefined);
}

export function noteTool(ctx: RunContext): Tool {
  return defineTool({
    name: "post_note",
    description: "Share a finding with the team (useful Mathlib lemma names, tactics that worked, dead ends).",
    input: z.object({ note: z.string().min(1).max(4000) }),
    run: async ({ note }) => {
      ctx.notes.push(note);
      return ok("Noted.");
    },
  });
}
