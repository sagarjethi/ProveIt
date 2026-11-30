import type { Diagnostic, GoalState, ProofSession, ProofTrace } from "@mathsui/core";
import type { LeanRepl } from "../repl.js";

const stripImports = (source: string) =>
  source
    .split("\n")
    .map((line) => (/^\s*import\s/.test(line) ? "" : line))
    .join("\n");

const splitGoals = (goals: string) => (goals.trim() ? goals.split(/\n\n(?=(?:case .*\n)?[^\n]*⊢|[^\n]*:)/).map((g) => g.trim()) : []);

/** ProofSession over the Lean REPL: diagnostics, goals per tactic, and proof traces. */
export class LeanProofSession implements ProofSession {
  constructor(private readonly repl: LeanRepl) {}

  async diagnostics(source: string): Promise<Diagnostic[]> {
    const response = await this.repl.run(stripImports(source));
    return (response.messages ?? []).map((m) => ({
      severity: m.severity,
      message: m.data,
      line: m.pos.line,
      column: m.pos.column,
    }));
  }

  async goalsAt(source: string, line: number, column: number): Promise<GoalState> {
    const response = await this.repl.run(stripImports(source), { allTactics: true });
    const tactics = response.tactics ?? [];
    const at = tactics
      .filter((t) => t.pos.line < line || (t.pos.line === line && t.pos.column <= column))
      .at(-1);
    return { goals: at ? splitGoals(at.goals) : [] };
  }

  async trace(problemId: string, source: string, theoremName: string): Promise<ProofTrace> {
    const response = await this.repl.run(stripImports(source), { allTactics: true });
    const errors = (response.messages ?? []).filter((m) => m.severity === "error");
    if (errors.length) throw new Error(`Cannot trace a proof with errors: ${errors[0]?.data}`);
    const tactics = (response.tactics ?? []).sort((a, b) => a.pos.line - b.pos.line || a.pos.column - b.pos.column);
    const steps = tactics.map((t, i) => {
      const next = tactics[i + 1];
      return {
        tactic: t.tactic,
        line: t.pos.line,
        goalsBefore: splitGoals(t.goals),
        goalsAfter: next ? splitGoals(next.goals) : [],
      };
    });
    return { problemId, theoremName, steps };
  }

  async close(): Promise<void> {
    await this.repl.close();
  }
}
