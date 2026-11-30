/**
 * Records a demo Team run for the Solve dashboard by driving the real engine with scripted
 * model turns and a fake verifier. Output: apps/web/src/solve/demo-run.json.
 * Run: pnpm exec tsx scripts/make-demo-run.ts
 */
import { writeFileSync } from "node:fs";
import { BUILTIN_TEMPLATES, runTemplate, type ModelEvent, type RunEvent } from "@mathsui/core";
import { FakeVerifier, InMemoryRunStore, ScriptedModelProvider, FAKE_MODEL } from "@mathsui/core/testing";
import { LocalPackSource } from "@mathsui/source-local";

const say = (text: string, out = 220): ModelEvent[] => [
  { type: "text_delta", text },
  { type: "usage", usage: { inputTokens: 2400, outputTokens: out } },
  { type: "stop", reason: "end_turn" },
];
let n = 0;
const call = (name: string, input: unknown): ModelEvent[] => [
  { type: "text_delta", text: "" },
  { type: "tool_call", call: { type: "tool_call", id: `c${n++}`, name, input } },
  { type: "usage", usage: { inputTokens: 3100, outputTokens: 340 } },
  { type: "stop", reason: "tool_use" },
];

const statement = `import Mathlib

open Finset

theorem MathsUI.GalileoOddSum.galileo_odd_sum (n : ℕ) :
    ∑ i ∈ range n, (2 * i + 1) = n ^ 2 := by
  sorry
`;
const step = `lemma gnomon_step (k : ℕ) : k ^ 2 + (2 * k + 1) = (k + 1) ^ 2 := by\n  ring`;
const base = `lemma odd_sum_zero : ∑ i ∈ range 0, (2 * i + 1) = 0 ^ 2 := by\n  simp`;
const proof = `${statement.replace(/theorem[\s\S]*$/, "")}${base}\n\n${step}\n\ntheorem MathsUI.GalileoOddSum.galileo_odd_sum (n : ℕ) :\n    ∑ i ∈ range n, (2 * i + 1) = n ^ 2 := by\n  induction n with\n  | zero => exact odd_sum_zero\n  | succ k ih => rw [sum_range_succ, ih, gnomon_step]`;

const script: ModelEvent[][] = [
  call("post_note", { note: "Finset.sum_range_succ peels off the last term; `ring` closes k^2 + (2k+1) = (k+1)^2." }),
  say("Scouting done: induction on n with sum_range_succ, then ring."),
  call("board_add", { title: "Base case: empty sum is 0^2", lemma: base.replace(/:= by[\s\S]*/, ":= by sorry") }),
  call("board_add", { title: "Gnomon step: add one L-shape to a square", lemma: step.replace(/:= by[\s\S]*/, ":= by sorry") }),
  say("Split into a base case and the gnomon step; the main proof is induction gluing them."),
  call("board_take", { id: "S1" }),
  call("board_done", { id: "S1", code: base }),
  call("board_take", { id: "S2" }),
  call("board_done", { id: "S2", code: step }),
  call("lean_submit", { source: proof.replace("rw [sum_range_succ, ih, gnomon_step]", "simp [ih]") }),
  call("lean_submit", { source: proof }),
  say("Accepted: induction with the gnomon step."),
];

const pack = await new LocalPackSource(new URL("../problems", import.meta.url).pathname).get("galileo-odd-sum");
const scripted = new ScriptedModelProvider(script);
// Honest label: this run is scripted, not a real model call.
const provider = { id: "scripted-demo", listModels: () => scripted.listModels(), run: (r: Parameters<typeof scripted.run>[0]) => scripted.run(r) };
const strong = { provider, model: { ...FAKE_MODEL, id: "claude-opus-5-5", displayName: "Claude Opus 5.5", pricing: { inputPerMTok: 4, outputPerMTok: 20 } } };
const fast = { provider, model: { ...FAKE_MODEL, id: "claude-sonnet-5-5", displayName: "Claude Sonnet 5.5", pricing: { inputPerMTok: 2, outputPerMTok: 10 } } };
const team = BUILTIN_TEMPLATES.find((t) => t.id === "team");
if (!team) throw new Error("no team template");
const events: RunEvent[] = [];
const result = await runTemplate(
  { ...team, nodes: team.nodes.map((node) => (node.role === "helpers" ? { ...node, parallel: 1 } : node)) },
  {
    meta: {
      runId: "demo-galileo",
      problemId: "galileo-odd-sum",
      templateId: "team",
      models: { strong: "scripted-demo/claude-opus-5-5", fast: "scripted-demo/claude-sonnet-5-5" },
      budgetUsd: 3,
      startedAt: "2026-11-30T17:00:00.000Z",
    },
    pack,
    statement,
    models: { strong, fast, creative: strong },
    // The scripted verifier accepts the final step that a real Lean check accepts; the first attempt (simp [ih]) leaves goals.
    verifier: new FakeVerifier("rw [sum_range_succ, ih, gnomon_step]"),
    store: new InMemoryRunStore(),
  },
  (e) => events.push(e),
);
// Space events out so a replay has a natural rhythm (0.6 s apart, longer for model turns).
let clock = Date.parse("2026-11-30T17:00:00.000Z");
for (const e of events) {
  clock += e.type === "usage" ? 2600 : e.type === "verdict" ? 1800 : 600;
  (e as { at: string }).at = new Date(clock).toISOString();
}
writeFileSync(new URL("../apps/web/src/solve/demo-run.json", import.meta.url), JSON.stringify(events, null, 1));
console.log(result.outcome, events.length, "events", result.totalCostUsd.toFixed(4));
