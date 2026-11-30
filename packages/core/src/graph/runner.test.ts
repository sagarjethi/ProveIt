import { describe, expect, it } from "vitest";
import { FakeVerifier, InMemoryRunStore, ScriptedModelProvider, FAKE_MODEL } from "../testing/fakes.js";
import type { ModelEvent } from "../ports/model.js";
import type { ProblemPack } from "../packs/schema.js";
import type { HumanGate } from "../agents/context.js";
import { BUILTIN_TEMPLATES } from "./builtin.js";
import { runTemplate } from "./runner.js";

const pack = {
  id: "galileo-odd-sum",
  title: "Galileo",
  scienceHook: "h",
  difficulty: 1,
  category: { math: { area: "Number theory", topic: "Induction" }, science: { field: "Physics", topic: "Free fall" } },
  claimPlain: "c",
  hypothesesPlain: [],
  honestyLine: "h",
  termLinks: [],
  level: {} as ProblemPack["level"],
  lean: { theoremName: "T", statementFile: "Statement.lean", solutionFile: "Solution.lean", banned: ["Bad.lemma"], bannedHardMode: [] },
} satisfies ProblemPack;

const call = (name: string, input: unknown, id = name): ModelEvent[] => [
  { type: "tool_call", call: { type: "tool_call", id, name, input } },
  { type: "usage", usage: { inputTokens: 1000, outputTokens: 100 } },
  { type: "stop", reason: "tool_use" },
];
const say = (text: string): ModelEvent[] => [
  { type: "text_delta", text },
  { type: "usage", usage: { inputTokens: 10, outputTokens: 10 } },
  { type: "stop", reason: "end_turn" },
];

function inputs(script: ModelEvent[][], extra: { humanGate?: HumanGate; budgetUsd?: number } = {}) {
  const provider = new ScriptedModelProvider(script);
  const binding = { provider, model: FAKE_MODEL };
  const store = new InMemoryRunStore();
  return {
    provider,
    store,
    run: {
      meta: { runId: "r1", problemId: pack.id, templateId: "x", models: {}, budgetUsd: extra.budgetUsd ?? 1, startedAt: "now" },
      pack,
      statement: "theorem T : True := by sorry",
      models: { strong: binding, fast: binding, creative: binding },
      verifier: new FakeVerifier("QED"),
      store,
      ...(extra.humanGate ? { humanGate: extra.humanGate } : {}),
    },
  };
}

const template = (id: string) => {
  const t = BUILTIN_TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(id);
  return t;
};

describe("runTemplate", () => {
  it("solo: repairs after a rejection and finishes solved", async () => {
    const { run, store } = inputs([
      call("lean_submit", { source: "attempt 1" }),
      call("lean_submit", { source: "QED proof" }),
    ]);
    const result = await runTemplate(template("solo"), run);
    expect(result.outcome).toBe("solved");
    expect(result.proof).toBe("QED proof");
    const events = await store.read("r1");
    expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i));
    expect(events.at(-1)?.type).toBe("run_finished");
    expect(events.filter((e) => e.type === "verdict").map((e) => e.type === "verdict" && e.verdict.status)).toEqual([
      "rejected",
      "accepted",
      "accepted",
    ]);
  });

  it("flags a banned lemma as a shortcut, not a solve", async () => {
    const { run } = inputs([call("lean_submit", { source: "QED by Bad.lemma" }), say("giving up")]);
    const result = await runTemplate({ ...template("solo"), maxSteps: 2 }, run);
    expect(result.outcome).toBe("failed");
  });

  it("team: splitter adds subgoals, helpers finish them, lead assembles", async () => {
    const { run, store } = inputs([
      say("scout: use Finset.sum_range_succ"),
      call("board_add", { title: "step", lemma: "lemma a : True := by sorry" }),
      say("split done"),
      call("board_take", { id: "S1" }),
      call("board_done", { id: "S1", code: "lemma a : True := trivial" }),
      call("lean_submit", { source: "lemma a : True := trivial\nQED" }),
    ]);
    const result = await runTemplate(template("team"), run);
    expect(result.outcome).toBe("solved");
    const boards = (await store.read("r1")).filter((e) => e.type === "board_updated");
    expect(boards.at(-1)?.type === "board_updated" && boards.at(-1)).toMatchObject({ items: [{ id: "S1", status: "done" }] });
  });

  it("human gate: a rejection sends the plan back to the splitter", async () => {
    const answers = [false, true];
    const humanGate: HumanGate = { ask: async () => ({ approved: answers.shift() ?? true, comment: "split differently" }) };
    const { run, store } = inputs(
      [
        say("scout"),
        call("board_add", { title: "bad", lemma: "lemma a : True := by sorry" }),
        say("split 1"),
        call("board_add", { title: "good", lemma: "lemma b : True := by sorry" }),
        say("split 2"),
        call("board_take", { id: "S2" }),
        call("board_done", { id: "S2", code: "lemma b : True := trivial" }),
        call("lean_submit", { source: "QED" }),
      ],
      { humanGate },
    );
    const result = await runTemplate(template("human-in-the-loop"), run);
    expect(result.outcome).toBe("solved");
    const gates = (await store.read("r1")).filter((e) => e.type === "human_gate_resolved");
    expect(gates).toHaveLength(2);
  });

  it("stops with budget_exhausted when spending passes the limit", async () => {
    const { run } = inputs([call("lean_submit", { source: "x" }), call("lean_submit", { source: "y" })], { budgetUsd: 0.0001 });
    const result = await runTemplate(template("solo"), run);
    expect(result.outcome).toBe("budget_exhausted");
  });
});
