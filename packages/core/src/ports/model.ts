/**
 * ModelProvider port: one adapter per model vendor (Anthropic, OpenAI-compatible, ...).
 * The core speaks only these normalised types; adapters translate vendor quirks.
 */

export type Role = "user" | "assistant";

export type TextPart = { type: "text"; text: string };
export type ToolCallPart = { type: "tool_call"; id: string; name: string; input: unknown };
export type ToolResultPart = {
  type: "tool_result";
  callId: string;
  content: string;
  isError: boolean;
};
/**
 * Vendor-specific content the adapter must get back unchanged on the next request
 * (for example reasoning blocks). The core stores and replays it but never reads it.
 */
export type OpaquePart = { type: "opaque"; provider: string; data: unknown };

export type ContentPart = TextPart | ToolCallPart | ToolResultPart | OpaquePart;

export interface Message {
  role: Role;
  content: ContentPart[];
}

/** A tool as offered to a model: JSON Schema for its input. */
export interface ToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

/** Vendor-neutral knob for how hard the model should think. */
export type Effort = "low" | "medium" | "high" | "max";

export interface ModelRequest {
  model: string;
  system: string;
  messages: Message[];
  tools: ToolSpec[];
  maxOutputTokens: number;
  effort?: Effort;
  signal?: AbortSignal;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

export type StopReason = "end_turn" | "tool_use" | "max_tokens" | "refusal" | "error";

export type ModelEvent =
  | { type: "text_delta"; text: string }
  | { type: "tool_call"; call: ToolCallPart }
  | { type: "opaque"; part: OpaquePart }
  | { type: "usage"; usage: Usage }
  | { type: "stop"; reason: StopReason; detail?: string };

export interface ModelPricing {
  /** US dollars per million tokens. */
  inputPerMTok: number;
  outputPerMTok: number;
  cacheReadPerMTok?: number;
}

export interface ModelInfo {
  id: string;
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number;
  capabilities: {
    toolCalling: boolean;
    streaming: boolean;
    reasoning: boolean;
  };
  pricing: ModelPricing;
}

export interface ModelProvider {
  /** Stable provider id used in config, for example "anthropic" or "openai-compat". */
  readonly id: string;
  listModels(): Promise<ModelInfo[]>;
  run(request: ModelRequest): AsyncIterable<ModelEvent>;
}

/** A provider plus a model id: what a template role resolves to. */
export interface ModelBinding {
  provider: ModelProvider;
  model: ModelInfo;
}

export function costUsd(usage: Usage, pricing: ModelPricing): number {
  const cacheRead = usage.cacheReadTokens ?? 0;
  const cacheReadPrice = pricing.cacheReadPerMTok ?? pricing.inputPerMTok;
  return (
    (usage.inputTokens * pricing.inputPerMTok +
      usage.outputTokens * pricing.outputPerMTok +
      cacheRead * cacheReadPrice) /
    1_000_000
  );
}
