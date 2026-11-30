/**
 * Verifier port: decides whether a proof counts. Lean is the first adapter;
 * the port leaves room for other checkers, each declaring the trust level it gives.
 */

export type TrustLevel = "kernel-checked" | "certified-computation" | "reproducible-computation";

export interface Diagnostic {
  severity: "error" | "warning" | "info";
  message: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
}

export interface CheckRequest {
  problemId: string;
  /** Full source of the submitted proof file. */
  source: string;
  /** Exact statement the proof must match (from the problem pack). */
  statement: string;
  /** Name of the theorem the submission must prove. */
  theoremName: string;
  /** Constants the proof may not reference (the no-shortcut rule). */
  bannedConstants: string[];
  signal?: AbortSignal;
}

export type VerdictStatus =
  /** Compiles, matches the statement, uses only allowed axioms and no banned constant. */
  | "accepted"
  /** Does not compile, contains sorry, or does not match the statement. */
  | "rejected"
  /** Correct proof but it references a banned constant. */
  | "shortcut"
  /** The checker itself failed (timeout, crash). Not the submitter's fault. */
  | "fault";

export interface Verdict {
  status: VerdictStatus;
  trust: TrustLevel;
  diagnostics: Diagnostic[];
  axioms: string[];
  usedBannedConstants: string[];
  durationMs: number;
  summary: string;
}

export interface Verifier {
  readonly id: string;
  readonly trust: TrustLevel;
  check(request: CheckRequest): Promise<Verdict>;
}
