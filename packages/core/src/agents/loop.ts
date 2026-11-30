import { costUsd, type ContentPart, type Effort, type Message, type ModelBinding, type StopReason, type ToolCallPart } from "../ports/model.js";
import { runTool, toToolSpec, type Tool } from "../ports/tool.js";
import type { RunContext } from "./context.js";

export interface AgentSpec {
  agentId: string;
  binding: ModelBinding;
  system: string;
  task: string;
  tools: Tool[];
  maxTurns: number;
  maxOutputTokens?: number;
  effort?: Effort;
  /** Stop early once this returns true (checked after every tool round). */
  isDone?: () => boolean;
}

export interface AgentResult {
  finalText: string;
  stopReason: StopReason | "max_turns" | "done";
  turns: number;
}

/**
 * Provider-independent tool loop: ask the model, run the tools it calls, feed results back,
 * repeat until it stops, the goal is reached, turns run out, or the budget is spent.
 */
export async function runAgent(ctx: RunContext, spec: AgentSpec): Promise<AgentResult> {
  const { binding } = spec;
  const toolsByName = new Map(spec.tools.map((tool) => [tool.name, tool]));
  const toolSpecs = spec.tools.map(toToolSpec);
  const messages: Message[] = [{ role: "user", content: [{ type: "text", text: spec.task }] }];
  let finalText = "";

  for (let turn = 1; turn <= spec.maxTurns; turn++) {
    ctx.assertNotCancelled();
    ctx.assertBudget();

    // Parts are kept in arrival order: vendors require reasoning blocks back unchanged and in place.
    const parts: ContentPart[] = [];
    const calls: ToolCallPart[] = [];
    let text = "";
    let stop: StopReason = "end_turn";

    const request = {
      model: binding.model.id,
      system: spec.system,
      messages,
      tools: toolSpecs,
      maxOutputTokens: spec.maxOutputTokens ?? Math.min(16_000, binding.model.maxOutputTokens),
      ...(spec.effort ? { effort: spec.effort } : {}),
      ...(ctx.inputs.signal ? { signal: ctx.inputs.signal } : {}),
    };

    for await (const event of binding.provider.run(request)) {
      switch (event.type) {
        case "text_delta": {
          text += event.text;
          const last = parts.at(-1);
          if (last?.type === "text") parts[parts.length - 1] = { type: "text", text: last.text + event.text };
          else parts.push({ type: "text", text: event.text });
          break;
        }
        case "tool_call":
          calls.push(event.call);
          parts.push(event.call);
          break;
        case "opaque":
          parts.push(event.part);
          break;
        case "usage": {
          const cost = costUsd(event.usage, binding.model.pricing);
          ctx.addCost(cost);
          ctx.emit({
            type: "usage",
            agentId: spec.agentId,
            model: `${binding.provider.id}/${binding.model.id}`,
            usage: event.usage,
            costUsd: cost,
            totalCostUsd: ctx.spentUsd,
          });
          break;
        }
        case "stop":
          stop = event.reason;
          break;
      }
    }

    if (text) {
      finalText = text;
      ctx.emit({ type: "agent_text", agentId: spec.agentId, text });
    }
    if (parts.length > 0) messages.push({ role: "assistant", content: parts });

    // Only a turn that ended to use tools gets its tool calls run; a cut-off call is never executed.
    if (stop !== "tool_use" || calls.length === 0) return { finalText, stopReason: stop, turns: turn };

    const results = await Promise.all(
      calls.map(async (call) => {
        ctx.emit({ type: "tool_called", agentId: spec.agentId, callId: call.id, tool: call.name, input: call.input });
        const tool = toolsByName.get(call.name);
        const result = tool
          ? await runTool(tool, call.input, {
              runId: ctx.runId,
              agentId: spec.agentId,
              ...(ctx.inputs.signal ? { signal: ctx.inputs.signal } : {}),
            })
          : { content: `Unknown tool ${call.name}`, isError: true };
        ctx.emit({
          type: "tool_result",
          agentId: spec.agentId,
          callId: call.id,
          tool: call.name,
          content: result.content,
          isError: result.isError,
          ...("data" in result && result.data !== undefined ? { data: result.data } : {}),
        });
        return { type: "tool_result" as const, callId: call.id, content: result.content, isError: result.isError };
      }),
    );
    messages.push({ role: "user", content: results });

    if (spec.isDone?.()) return { finalText, stopReason: "done", turns: turn };
  }
  return { finalText, stopReason: "max_turns", turns: spec.maxTurns };
}
