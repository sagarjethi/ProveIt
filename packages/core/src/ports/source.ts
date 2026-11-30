import type { ProblemPack } from "../packs/schema.js";

/**
 * ProblemSource port: where problems come from. Local problem packs now;
 * Left to Solve (leases, heartbeats, pull requests) later.
 */

export interface PackSummary {
  id: string;
  title: string;
  scienceHook: string;
  difficulty: number;
  engine: string;
}

export interface SolvedProof {
  problemId: string;
  source: string;
  runId: string;
}

export interface ProblemSource {
  readonly id: string;
  list(): Promise<PackSummary[]>;
  get(id: string): Promise<ProblemPack>;
  /** The exact Lean statement file (with its single sorry). */
  statement(id: string): Promise<string>;
  /** Store an accepted proof. Remote sources may open a pull request instead. */
  saveSolution?(proof: SolvedProof): Promise<void>;
}
