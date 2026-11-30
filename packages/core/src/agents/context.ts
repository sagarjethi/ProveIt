import type { ModelBinding } from "../ports/model.js";
import type { Verdict, Verifier } from "../ports/verifier.js";
import type { ProofSession } from "../ports/proof-session.js";
import type { RunStore } from "../ports/run-store.js";
import type { RunEvent, RunEventBody, RunMeta } from "../events/run-events.js";
import type { ProblemPack } from "../packs/schema.js";
import { Board } from "./board.js";

export type ModelRole = "strong" | "fast" | "creative";

export interface HumanDecision {
  approved: boolean;
  comment?: string;
}

/** Front ends answer human gates through this port. */
export interface HumanGate {
  ask(gateId: string, question: string, proposal: string, signal?: AbortSignal): Promise<HumanDecision>;
}

export class BudgetExceeded extends Error {
  constructor(spent: number, limit: number) {
    super(`Budget exhausted: $${spent.toFixed(4)} of $${limit.toFixed(2)}`);
  }
}

export interface RunInputs {
  meta: RunMeta;
  pack: ProblemPack;
  /** Exact statement file with its single sorry. */
  statement: string;
  models: Record<ModelRole, ModelBinding>;
  verifier: Verifier;
  session?: ProofSession;
  store: RunStore;
  humanGate?: HumanGate;
  hardMode?: boolean;
  signal?: AbortSignal;
}

/** Shared state of one run: event log, budget, board, latest candidate and verdict. */
export class RunContext {
  readonly board: Board;
  spentUsd = 0;
  candidate: string | undefined;
  lastVerdict: Verdict | undefined;
  /** Free-form findings from the scout, shared with later roles. */
  readonly notes: string[] = [];
  private seq = 0;
  private readonly listeners = new Set<(event: RunEvent) => void>();
  private chain: Promise<void> = Promise.resolve();

  constructor(readonly inputs: RunInputs) {
    this.board = new Board((items) => this.emit({ type: "board_updated", items }));
  }

  get runId(): string {
    return this.inputs.meta.runId;
  }

  get banned(): string[] {
    const lean = this.inputs.pack.lean;
    return this.inputs.hardMode ? [...lean.banned, ...lean.bannedHardMode] : lean.banned;
  }

  subscribe(listener: (event: RunEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Appends an event in order; store writes are serialised so the log never reorders. */
  emit(body: RunEventBody): RunEvent {
    const event = { ...body, runId: this.runId, seq: this.seq++, at: new Date().toISOString() } as RunEvent;
    this.chain = this.chain.then(() => this.inputs.store.append(event));
    for (const listener of this.listeners) listener(event);
    return event;
  }

  /** Resolves once every emitted event has been written to the store. */
  flush(): Promise<void> {
    return this.chain;
  }

  addCost(costUsd: number): void {
    this.spentUsd += costUsd;
  }

  get budgetLeftUsd(): number {
    return this.inputs.meta.budgetUsd - this.spentUsd;
  }

  assertBudget(): void {
    if (this.budgetLeftUsd <= 0) throw new BudgetExceeded(this.spentUsd, this.inputs.meta.budgetUsd);
  }

  assertNotCancelled(): void {
    this.inputs.signal?.throwIfAborted();
  }
}
