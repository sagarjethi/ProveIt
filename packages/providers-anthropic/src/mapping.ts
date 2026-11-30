import type Anthropic from "@anthropic-ai/sdk";
import type { ContentPart, Effort, Message, StopReason, ToolSpec } from "@mathsui/core";

/** Provider tag on OpaquePart values this adapter emits and replays. */
export const OPAQUE_PROVIDER = "anthropic";

/**
 * Translates our messages into Anthropic message params.
 * - Consecutive messages with the same role are merged, so every tool result answering one
 *   assistant turn lands in a single user message (splitting them teaches the model to stop
 *   making parallel calls).
 * - In a user message, tool_result blocks come first, as the API requires.
 * - OpaquePart values tagged "anthropic" (thinking blocks) are replayed verbatim, in place;
 *   opaque parts from any other provider are dropped.
 */
export function toAnthropicMessages(messages: Message[]): Anthropic.MessageParam[] {
  const out: { role: "user" | "assistant"; content: Anthropic.ContentBlockParam[] }[] = [];
  for (const message of messages) {
    const blocks = message.content.flatMap(toBlock);
    if (blocks.length === 0) continue;
    const last = out.at(-1);
    if (last && last.role === message.role) last.content.push(...blocks);
    else out.push({ role: message.role, content: blocks });
  }
  for (const message of out) {
    if (message.role === "user") {
      const results = message.content.filter((block) => block.type === "tool_result");
      const rest = message.content.filter((block) => block.type !== "tool_result");
      message.content = [...results, ...rest];
    }
  }
  return out;
}

function toBlock(part: ContentPart): Anthropic.ContentBlockParam[] {
  switch (part.type) {
    case "text":
      // The API rejects empty text blocks.
      return part.text.length > 0 ? [{ type: "text", text: part.text }] : [];
    case "tool_call":
      return [{ type: "tool_use", id: part.id, name: part.name, input: part.input ?? {} }];
    case "tool_result":
      return [
        {
          type: "tool_result",
          tool_use_id: part.callId,
          content: part.content,
          is_error: part.isError,
        },
      ];
    case "opaque":
      return part.provider === OPAQUE_PROVIDER ? [part.data as Anthropic.ContentBlockParam] : [];
  }
}

export function toAnthropicTools(tools: ToolSpec[]): Anthropic.Tool[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: { ...tool.inputSchema, type: "object" } as Anthropic.Tool.InputSchema,
    // Stream tool input as it is generated; the adapter parses it strictly and the core
    // validates it against the tool's zod schema before running the tool.
    eager_input_streaming: true,
  }));
}

/** Our effort levels are a subset of Anthropic's (`low` | `medium` | `high` | `xhigh` | `max`). */
export function toAnthropicEffort(effort: Effort): NonNullable<Anthropic.OutputConfig["effort"]> {
  return effort;
}

export function toStopReason(reason: Anthropic.StopReason | null): {
  reason: StopReason;
  detail?: string;
} {
  switch (reason) {
    case "end_turn":
    case "stop_sequence":
      return { reason: "end_turn" };
    case "tool_use":
      return { reason: "tool_use" };
    case "max_tokens":
      return { reason: "max_tokens" };
    case "model_context_window_exceeded":
      return { reason: "max_tokens", detail: "model context window exceeded" };
    case "refusal":
      return { reason: "refusal" };
    case "pause_turn":
      // Only server tools pause a turn, and this adapter offers none.
      return { reason: "error", detail: "unexpected stop_reason pause_turn" };
    case null:
      return { reason: "error", detail: "stream ended without a stop_reason" };
    default:
      return { reason: "error", detail: `unknown stop_reason ${String(reason)}` };
  }
}
