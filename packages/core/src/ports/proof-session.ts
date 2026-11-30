import type { Diagnostic } from "./verifier.js";

/**
 * ProofSession port: interactive access to a proof assistant for agents (goal states)
 * and for people (the Proof Explorer and, later, the live editor).
 */

export interface GoalState {
  /** Pretty-printed goals, one string per open goal. Empty when the proof is complete. */
  goals: string[];
}

export interface TraceStep {
  /** The tactic text as written in the source. */
  tactic: string;
  line: number;
  goalsBefore: string[];
  goalsAfter: string[];
}

export interface ProofTrace {
  problemId: string;
  theoremName: string;
  steps: TraceStep[];
}

export interface ProofSession {
  /** Goals at the given position (1-based line and column) of `source`. */
  goalsAt(source: string, line: number, column: number): Promise<GoalState>;
  /** Diagnostics for `source` without the full verdict pipeline (fast feedback). */
  diagnostics(source: string): Promise<Diagnostic[]>;
  /** Goal state before and after every tactic of an accepted proof. */
  trace(problemId: string, source: string, theoremName: string): Promise<ProofTrace>;
  close(): Promise<void>;
}
