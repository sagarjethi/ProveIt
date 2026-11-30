import Anthropic from "@anthropic-ai/sdk";
import type { ModelEvent, ModelInfo, ModelProvider, ModelRequest, Usage } from "@mathsui/core";
import { ANTHROPIC_MODELS } from "./models.js";
import {
  OPAQUE_PROVIDER,
  toAnthropicEffort,
  toAnthropicMessages,
  toAnthropicTools,
  toStopReason,
} from "./mapping.js";

export interface AnthropicProviderOptions {
  /** Explicit API key. When omitted the SDK resolves credentials its default way
   * (ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile). */
  apiKey?: string;
  /** Pre-built client, mainly so tests can inject a fake. Wins over `apiKey`. */
  client?: Anthropic;
}

/** Per content block state while a response streams in. */
type BlockState =
  | { type: "tool_use"; id: string; name: string; json: string }
  | { type: "thinking"; thinking: string; signature: string }
  | { type: "redacted_thinking"; data: string }
  | { type: "other" };

/** ModelProvider for Claude models through the official Anthropic SDK (streaming Messages API). */
export class AnthropicProvider implements ModelProvider {
  readonly id = "anthropic";
  private readonly apiKey: string | undefined;
  private client: Anthropic | undefined;

  constructor(options: AnthropicProviderOptions = {}) {
    this.apiKey = options.apiKey;
    this.client = options.client;
  }

  async listModels(): Promise<ModelInfo[]> {
    return ANTHROPIC_MODELS.map((model) => structuredClone(model));
  }

  /** Created lazily so constructing the provider (for listModels) never needs credentials. */
  private getClient(): Anthropic {
    this.client ??=
      this.apiKey === undefined ? new Anthropic() : new Anthropic({ apiKey: this.apiKey });
    return this.client;
  }

  async *run(request: ModelRequest): AsyncIterable<ModelEvent> {
    const blocks = new Map<number, BlockState>();
    const usage: Usage = { inputTokens: 0, outputTokens: 0 };
    let sawUsage = false;
    let stopReason: Anthropic.StopReason | null = null;
    let stopDetails: Anthropic.RefusalStopDetails | null = null;
    let toolInputError: string | undefined;
    let stream: ReturnType<Anthropic["messages"]["stream"]> | undefined;
    let finished = false;

    try {
      const tools = toAnthropicTools(request.tools);
      stream = this.getClient().messages.stream(
        {
          model: request.model,
          max_tokens: request.maxOutputTokens,
          ...(request.system ? { system: request.system } : {}),
          messages: toAnthropicMessages(request.messages),
          ...(tools.length > 0 ? { tools } : {}),
          thinking: { type: "adaptive" },
          ...(request.effort
            ? { output_config: { effort: toAnthropicEffort(request.effort) } }
            : {}),
        },
        request.signal ? { signal: request.signal } : undefined,
      );

      for await (const event of stream) {
        switch (event.type) {
          case "message_start": {
            const u = event.message.usage;
            usage.inputTokens = u.input_tokens;
            usage.outputTokens = u.output_tokens;
            setCacheUsage(usage, u.cache_read_input_tokens, u.cache_creation_input_tokens);
            sawUsage = true;
            break;
          }
          case "content_block_start": {
            const block = event.content_block;
            if (block.type === "tool_use") {
              blocks.set(event.index, {
                type: "tool_use",
                id: block.id,
                name: block.name,
                json: "",
              });
            } else if (block.type === "thinking") {
              blocks.set(event.index, {
                type: "thinking",
                thinking: block.thinking,
                signature: block.signature,
              });
            } else if (block.type === "redacted_thinking") {
              blocks.set(event.index, { type: "redacted_thinking", data: block.data });
            } else {
              blocks.set(event.index, { type: "other" });
              if (block.type === "text" && block.text)
                yield { type: "text_delta", text: block.text };
            }
            break;
          }
          case "content_block_delta": {
            const state = blocks.get(event.index);
            const delta = event.delta;
            if (delta.type === "text_delta") {
              if (delta.text) yield { type: "text_delta", text: delta.text };
            } else if (delta.type === "input_json_delta" && state?.type === "tool_use") {
              state.json += delta.partial_json;
            } else if (delta.type === "thinking_delta" && state?.type === "thinking") {
              state.thinking += delta.thinking;
            } else if (delta.type === "signature_delta" && state?.type === "thinking") {
              state.signature = delta.signature;
            }
            break;
          }
          case "content_block_stop": {
            const state = blocks.get(event.index);
            if (state?.type === "tool_use") {
              const parsed = parseToolInput(state.json);
              if (parsed.ok) {
                yield {
                  type: "tool_call",
                  call: { type: "tool_call", id: state.id, name: state.name, input: parsed.value },
                };
              } else {
                toolInputError ??= `tool ${state.name} (${state.id}) sent input that is not valid JSON: ${parsed.error}`;
              }
            } else if (state?.type === "thinking") {
              const data: Anthropic.ThinkingBlockParam = {
                type: "thinking",
                thinking: state.thinking,
                signature: state.signature,
              };
              yield { type: "opaque", part: { type: "opaque", provider: OPAQUE_PROVIDER, data } };
            } else if (state?.type === "redacted_thinking") {
              const data: Anthropic.RedactedThinkingBlockParam = {
                type: "redacted_thinking",
                data: state.data,
              };
              yield { type: "opaque", part: { type: "opaque", provider: OPAQUE_PROVIDER, data } };
            }
            break;
          }
          case "message_delta": {
            stopReason = event.delta.stop_reason;
            stopDetails = event.delta.stop_details;
            const u = event.usage;
            if (u.input_tokens !== null) usage.inputTokens = u.input_tokens;
            usage.outputTokens = u.output_tokens;
            setCacheUsage(usage, u.cache_read_input_tokens, u.cache_creation_input_tokens);
            sawUsage = true;
            break;
          }
          case "message_stop":
            break;
        }
      }
      finished = true;
    } catch (error) {
      finished = true;
      if (sawUsage) yield { type: "usage", usage };
      yield { type: "stop", reason: "error", detail: describeError(error, request.signal) };
      return;
    } finally {
      // The consumer stopped iterating early: cancel the HTTP stream.
      if (!finished) stream?.abort();
    }

    if (sawUsage) yield { type: "usage", usage };

    // Check stop_reason first: a refusal or max_tokens can cut a tool_use off mid-input,
    // and that (not the broken JSON) is the real reason the turn ended.
    const mapped = toStopReason(stopReason);
    if (mapped.reason === "refusal") {
      const detail = refusalDetail(stopDetails);
      yield { type: "stop", reason: "refusal", ...(detail ? { detail } : {}) };
    } else if (mapped.reason === "max_tokens" || mapped.reason === "error") {
      yield {
        type: "stop",
        reason: mapped.reason,
        ...(mapped.detail ? { detail: mapped.detail } : {}),
      };
    } else if (toolInputError) {
      yield { type: "stop", reason: "error", detail: toolInputError };
    } else {
      yield { type: "stop", reason: mapped.reason };
    }
  }
}

function setCacheUsage(usage: Usage, read: number | null, write: number | null): void {
  if (read !== null) usage.cacheReadTokens = read;
  if (write !== null) usage.cacheWriteTokens = write;
}

function parseToolInput(json: string): { ok: true; value: unknown } | { ok: false; error: string } {
  // A tool with no parameters may stream no input fragments at all.
  if (json.trim() === "") return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(json) as unknown };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function refusalDetail(details: Anthropic.RefusalStopDetails | null): string | undefined {
  if (!details) return undefined;
  const parts = [
    details.category ? `category ${details.category}` : undefined,
    details.explanation ?? undefined,
  ];
  const text = parts.filter((part): part is string => Boolean(part)).join(": ");
  return text || undefined;
}

function describeError(error: unknown, signal: AbortSignal | undefined): string {
  if (error instanceof Anthropic.APIUserAbortError || signal?.aborted) return "aborted";
  if (error instanceof Anthropic.APIError) {
    return error.status === undefined ? error.message : `HTTP ${error.status}: ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}
