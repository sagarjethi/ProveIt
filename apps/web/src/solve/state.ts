import type { BoardItem, RunEvent, RunMeta, Verdict } from "@mathsui/core";

/** Everything the Solve dashboard shows, derived purely from a prefix of a run's event log. */

export type NodeStatus = "waiting" | "running" | "ok" | "failed";

export interface NodeView {
  readonly nodeId: string;
  readonly status: NodeStatus;
  readonly role?: string;
  readonly model?: string;
  readonly visits: number;
}

export type LogKind = "text" | "tool" | "result" | "error" | "verdict" | "gate" | "system";

export interface LogLine {
  readonly seq: number;
  readonly at: string;
  readonly agent: string;
  readonly kind: LogKind;
  readonly text: string;
}

export interface RunView {
  readonly meta?: RunMeta;
  readonly nodes: ReadonlyMap<string, NodeView>;
  readonly activeAgent?: string;
  readonly board: readonly BoardItem[];
  readonly log: readonly LogLine[];
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
  readonly verdict?: Verdict;
  readonly verdicts: number;
  readonly outcome?: "solved" | "failed" | "budget_exhausted" | "cancelled";
  readonly proof?: string;
  readonly startedAt?: string;
  readonly lastAt?: string;
  readonly pendingGate?: { gateId: string; question: string; proposal: string };
}

export const EMPTY_RUN: RunView = {
  nodes: new Map(),
  board: [],
  log: [],
  inputTokens: 0,
  outputTokens: 0,
  costUsd: 0,
  verdicts: 0,
};

const short = (value: unknown, max = 160): string => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export function reduce(state: RunView, event: RunEvent): RunView {
  const line = (agent: string, kind: LogKind, text: string): LogLine[] => [
    ...state.log,
    { seq: event.seq, at: event.at, agent, kind, text },
  ];
  const base = { ...state, lastAt: event.at };
  switch (event.type) {
    case "run_started":
      return { ...base, meta: event.meta, startedAt: event.at, log: line("engine", "system", `Run started: ${event.meta.templateId}`) };
    case "node_started": {
      const nodes = new Map(state.nodes);
      const prev = nodes.get(event.nodeId);
      nodes.set(event.nodeId, { nodeId: event.nodeId, status: "running", role: event.role, model: event.model, visits: (prev?.visits ?? 0) + 1 });
      return { ...base, nodes, activeAgent: event.agentId };
    }
    case "node_finished": {
      const nodes = new Map(state.nodes);
      const prev = nodes.get(event.nodeId);
      nodes.set(event.nodeId, { ...(prev ?? { nodeId: event.nodeId, visits: 1 }), status: event.outcome === "ok" ? "ok" : "failed" });
      return { ...base, nodes };
    }
    case "agent_text":
      return event.text.trim() ? { ...base, log: line(event.agentId, "text", event.text.trim()) } : base;
    case "tool_called":
      return { ...base, log: line(event.agentId, "tool", `${event.tool}(${short(event.input, 120)})`) };
    case "tool_result":
      return { ...base, log: line(event.agentId, event.isError ? "error" : "result", `${event.tool}: ${short(event.content)}`) };
    case "board_updated":
      return { ...base, board: event.items };
    case "verdict":
      return {
        ...base,
        verdict: event.verdict,
        verdicts: state.verdicts + 1,
        log: line(event.agentId, "verdict", `Lean verdict: ${event.verdict.status}. ${event.verdict.summary}`),
      };
    case "usage":
      return {
        ...base,
        inputTokens: state.inputTokens + event.usage.inputTokens,
        outputTokens: state.outputTokens + event.usage.outputTokens,
        costUsd: event.totalCostUsd,
      };
    case "human_gate_requested":
      return { ...base, pendingGate: { gateId: event.gateId, question: event.question, proposal: event.proposal }, log: line("human", "gate", event.question) };
    case "human_gate_resolved": {
      const { pendingGate: _resolved, ...rest } = base;
      return { ...rest, log: line("human", "gate", event.approved ? "Plan approved." : `Plan rejected${event.comment ? `: ${event.comment}` : "."}`) };
    }
    case "run_finished":
      return {
        ...base,
        outcome: event.outcome,
        costUsd: event.totalCostUsd,
        ...(event.proof ? { proof: event.proof } : {}),
        log: line("engine", "system", `Run finished: ${event.outcome}`),
      };
  }
}

export function replay(events: readonly RunEvent[], count = events.length): RunView {
  let state = EMPTY_RUN;
  for (let i = 0; i < Math.min(count, events.length); i++) state = reduce(state, events[i] as RunEvent);
  return state;
}

export function elapsedSeconds(view: RunView): number {
  if (!view.startedAt || !view.lastAt) return 0;
  return Math.max(0, (Date.parse(view.lastAt) - Date.parse(view.startedAt)) / 1000);
}
