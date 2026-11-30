import type OpenAI from "openai";
import type {
  Effort,
  Message,
  StopReason,
  TextPart,
  ToolCallPart,
  ToolResultPart,
  ToolSpec,
} from "@mathsui/core";

type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

/**
 * Translates our conversation into Chat Completions messages.
 * - The system prompt becomes a leading `system` message.
 * - Tool results become `tool` messages, placed before any user text from the same message so
 *   they directly follow the assistant message that requested them.
 * - Opaque parts are dropped: this protocol has no way to carry them, and parts from other
 *   providers must never leak into a request.
 */
export function toChatMessages(system: string, messages: Message[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  if (system) out.push({ role: "system", content: system });
  for (const message of messages) {
    const texts = message.content.filter((part): part is TextPart => part.type === "text");
    const text = texts.map((part) => part.text).join("");
    if (message.role === "assistant") {
      const calls = message.content.filter(
        (part): part is ToolCallPart => part.type === "tool_call",
      );
      if (!text && calls.length === 0) continue;
      out.push({
        role: "assistant",
        content: text || null,
        ...(calls.length > 0
          ? {
              tool_calls: calls.map((call) => ({
                id: call.id,
                type: "function" as const,
                function: { name: call.name, arguments: JSON.stringify(call.input ?? {}) },
              })),
            }
          : {}),
      });
    } else {
      const results = message.content.filter(
        (part): part is ToolResultPart => part.type === "tool_result",
      );
      for (const result of results) {
        out.push({
          role: "tool",
          tool_call_id: result.callId,
          // Chat Completions has no error flag on tool messages, so say it in the content.
          content: result.isError ? `Error: ${result.content}` : result.content,
        });
      }
      if (text) out.push({ role: "user", content: text });
    }
  }
  return out;
}

export function toChatTools(
  tools: ToolSpec[],
): OpenAI.Chat.Completions.ChatCompletionFunctionTool[] {
  return tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
  }));
}

/**
 * `xhigh` and `max` are not accepted by most OpenAI-compatible servers, so `max` maps to the
 * highest widely supported level.
 */
export function toReasoningEffort(effort: Effort): "low" | "medium" | "high" {
  return effort === "max" ? "high" : effort;
}

export type FinishReason = OpenAI.Chat.Completions.ChatCompletionChunk.Choice["finish_reason"];

export function toStopReason(
  reason: FinishReason,
  hasToolCalls: boolean,
): { reason: StopReason; detail?: string } {
  switch (reason) {
    case "tool_calls":
    case "function_call":
      return { reason: "tool_use" };
    case "stop":
      // Some servers (older Ollama builds among them) report "stop" for a turn that made tool calls.
      return { reason: hasToolCalls ? "tool_use" : "end_turn" };
    case "length":
      return { reason: "max_tokens" };
    case "content_filter":
      return { reason: "refusal", detail: "content_filter" };
    case null:
      return { reason: "error", detail: "stream ended without a finish_reason" };
    default:
      return { reason: "error", detail: `unknown finish_reason ${String(reason)}` };
  }
}
