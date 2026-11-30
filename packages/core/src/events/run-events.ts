import type { Usage } from "../ports/model.js";
import type { Verdict } from "../ports/verifier.js";

/**
 * Everything a run does is one of these events, appended to the run's log in order.
 * Front ends (web, CLI, MCP) only ever read events and send commands; they never
 * reach into the engine. Shared contract with the Fable lane: change by note under T13.
 */

export interface RunMeta {
  runId: string;
  problemId: string;
  templateId: string;
  /** Model role (strong, fast, creative) -> "provider/model". */
  models: Record<string, string>;
  budgetUsd: number;
  startedAt: string;
}

export type BoardItemStatus = "open" | "taken" | "done" | "dead";

export interface BoardItem {
  id: string;
  title: string;
  /** Lean signature of the subgoal, for example `lemma gnomon (k : ℕ) : ...`. */
  lemma: string;
  status: BoardItemStatus;
  owner?: string;
  /** Lean code for done items, reason for dead items. */
  detail?: string;
}

interface Base {
  runId: string;
  /** Position in the run's log, starting at 0. */
  seq: number;
  /** ISO timestamp. */
  at: string;
}

export type RunEventBody =
  | { type: "run_started"; meta: RunMeta }
  | { type: "node_started"; nodeId: string; role: string; agentId: string; model: string }
  | { type: "node_finished"; nodeId: string; agentId: string; outcome: "ok" | "failed" | "skipped" }
  | { type: "agent_text"; agentId: string; text: string }
  | { type: "tool_called"; agentId: string; callId: string; tool: string; input: unknown }
  | {
      type: "tool_result";
      agentId: string;
      callId: string;
      tool: string;
      content: string;
      isError: boolean;
      data?: unknown;
    }
  | { type: "board_updated"; items: BoardItem[] }
  | { type: "verdict"; agentId: string; verdict: Verdict; source: string }
  | {
      type: "usage";
      agentId: string;
      model: string;
      usage: Usage;
      costUsd: number;
      totalCostUsd: number;
    }
  | { type: "human_gate_requested"; gateId: string; question: string; proposal: string }
  | { type: "human_gate_resolved"; gateId: string; approved: boolean; comment?: string }
  | {
      type: "run_finished";
      outcome: "solved" | "failed" | "budget_exhausted" | "cancelled";
      proof?: string;
      totalCostUsd: number;
    };

export type RunEvent = Base & RunEventBody;

export type RunEventType = RunEvent["type"];
