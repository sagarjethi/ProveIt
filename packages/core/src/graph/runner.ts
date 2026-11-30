import { BudgetExceeded, RunContext, type RunInputs } from "../agents/context.js";
import { ROLE_HANDLERS, type NodeOutcome } from "../agents/roles.js";
import type { RunEvent } from "../events/run-events.js";
import type { Template } from "./template.js";

export interface RunResult {
  outcome: "solved" | "failed" | "budget_exhausted" | "cancelled";
  proof?: string;
  totalCostUsd: number;
}

/**
 * Walks a template graph: run the current node's role, follow the edge for its outcome,
 * stop when no edge matches or maxSteps is reached. The run counts as solved only when
 * the latest Lean verdict is accepted.
 */
export async function runTemplate(
  template: Template,
  inputs: RunInputs,
  onEvent?: (event: RunEvent) => void,
): Promise<RunResult> {
  const ctx = new RunContext(inputs);
  const unsubscribe = onEvent ? ctx.subscribe(onEvent) : () => {};
  await inputs.store.create(inputs.meta);
  ctx.emit({ type: "run_started", meta: inputs.meta });

  const nodes = new Map(template.nodes.map((node) => [node.id, node]));
  const visits = new Map<string, number>();
  let current: string | undefined = template.entry;
  let steps = 0;
  let result: RunResult;

  try {
    while (current && steps < template.maxSteps) {
      ctx.assertNotCancelled();
      const node = nodes.get(current);
      if (!node) throw new Error(`Unknown node ${current}`);
      steps++;
      const visit = (visits.get(node.id) ?? 0) + 1;
      visits.set(node.id, visit);
      const agentId = visit === 1 ? node.id : `${node.id}#${visit}`;
      const binding = inputs.models[node.model];
      ctx.emit({
        type: "node_started",
        nodeId: node.id,
        role: node.role,
        agentId,
        model: `${binding.provider.id}/${binding.model.id}`,
      });

      let outcome: NodeOutcome;
      try {
        outcome = await ROLE_HANDLERS[node.role](ctx, node, agentId);
      } catch (error) {
        ctx.emit({ type: "node_finished", nodeId: node.id, agentId, outcome: "failed" });
        throw error;
      }
      ctx.emit({ type: "node_finished", nodeId: node.id, agentId, outcome });

      if (ctx.lastVerdict?.status === "accepted" && node.role === "checker") break;
      current = template.edges.find((e) => e.from === node.id && (e.on === outcome || e.on === "any"))?.to;
    }
    const solved = ctx.lastVerdict?.status === "accepted" && ctx.candidate !== undefined;
    result = solved
      ? { outcome: "solved", proof: ctx.candidate as string, totalCostUsd: ctx.spentUsd }
      : { outcome: "failed", totalCostUsd: ctx.spentUsd };
  } catch (error) {
    if (error instanceof BudgetExceeded) {
      result = { outcome: "budget_exhausted", totalCostUsd: ctx.spentUsd };
    } else if (inputs.signal?.aborted) {
      result = { outcome: "cancelled", totalCostUsd: ctx.spentUsd };
    } else {
      ctx.emit({ type: "agent_text", agentId: "engine", text: `Run error: ${error instanceof Error ? error.message : String(error)}` });
      result = { outcome: "failed", totalCostUsd: ctx.spentUsd };
    }
  }

  ctx.emit({
    type: "run_finished",
    outcome: result.outcome,
    ...(result.proof ? { proof: result.proof } : {}),
    totalCostUsd: result.totalCostUsd,
  });
  await ctx.flush();
  unsubscribe();
  return result;
}
