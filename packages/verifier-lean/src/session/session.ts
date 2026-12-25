import type { Diagnostic, GoalState, ProofSession, ProofTrace } from "@mathsui/core";
import type { LeanRepl, ReplResponse } from "../repl.js";
import { lintScratch, removeImports } from "../source-policy.js";

const splitGoals = (goals: string) => (goals.trim() ? goals.split(/\n\n(?=(?:case .*\n)?[^\n]*⊢|[^\n]*:)/).map((g) => g.trim()) : []);

const refusal = (labels: string[]) => `Not allowed here: ${labels.join(", ")}`;

/** ProofSession over the Lean REPL: diagnostics, goals per tactic, and proof traces. */
export class LeanProofSession implements ProofSession {
  constructor(private readonly repl: LeanRepl) {}

  async diagnostics(source: string): Promise<Diagnostic[]> {
    const refused = lintScratch(source);
    if (refused.length) return [{ severity: "error", message: refusal(refused) }];
    const response = await this.repl.run(removeImports(source));
    return (response.messages ?? []).map((m) => ({
      severity: m.severity,
      message: m.data,
      line: m.pos.line,
      column: m.pos.column,
    }));
  }

  async goalsAt(source: string, line: number, column: number): Promise<GoalState> {
    const response = await this.runTactics(source);
    const tactics = response.tactics ?? [];
    const at = tactics
      .filter((t) => t.pos.line < line || (t.pos.line === line && t.pos.column <= column))
      .at(-1);
    return { goals: at ? splitGoals(at.goals) : [] };
  }

  async trace(problemId: string, source: string, theoremName: string): Promise<ProofTrace> {
    const response = await this.runTactics(source);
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

  private async runTactics(source: string): Promise<ReplResponse> {
    const refused = lintScratch(source);
    if (refused.length) throw new Error(refusal(refused));
    return this.repl.run(removeImports(source), { allTactics: true });
  }

  async close(): Promise<void> {
    await this.repl.close();
  }
}
