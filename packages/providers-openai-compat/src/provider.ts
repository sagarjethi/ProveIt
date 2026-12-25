import OpenAI from "openai";
import type {
  ModelEvent,
  ModelInfo,
  ModelProvider,
  ModelRequest,
  ToolCallPart,
  Usage,
} from "@mathsui/core";
import {
  toChatMessages,
  toChatTools,
  toReasoningEffort,
  toStopReason,
  type FinishReason,
} from "./mapping.js";

export interface OpenAICompatProviderOptions {
  /** Provider id used in config. Defaults to "openai-compat"; set it to tell several hosts apart. */
  id?: string;
  /** Server root including `/v1`, for example `http://localhost:11434/v1` for Ollama.
   * Omitted means OpenAI (or OPENAI_BASE_URL). */
  baseURL?: string;
  /** API key. Omitted means OPENAI_API_KEY; for a custom `baseURL` with neither set, a
   * placeholder is sent because local servers such as Ollama and vLLM ignore it. */
  apiKey?: string;
  /** Models this host serves, with their prices. Configured, not discovered: prices differ by host. */
  models: ModelInfo[];
  /** Name of the output-limit field. Defaults to `max_completion_tokens` for OpenAI itself and
   * `max_tokens` (the most widely supported) when a custom `baseURL` is set. */
  maxTokensField?: "max_tokens" | "max_completion_tokens";
  /** Pre-built client, mainly so tests can inject a fake. Wins over `baseURL` and `apiKey`. */
  client?: OpenAI;
}

interface PendingCall {
  id: string;
  name: string;
  args: string;
}

/** ModelProvider for any server speaking the OpenAI Chat Completions protocol (OpenAI, OpenRouter, Ollama, vLLM, ...). */
export class OpenAICompatProvider implements ModelProvider {
  readonly id: string;
  private readonly models: ModelInfo[];
  private readonly baseURL: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly maxTokensField: "max_tokens" | "max_completion_tokens";
  private client: OpenAI | undefined;

  constructor(options: OpenAICompatProviderOptions) {
    this.id = options.id ?? "openai-compat";
    this.models = options.models.map((model) => structuredClone(model));
    this.baseURL = options.baseURL;
    this.apiKey = options.apiKey;
    this.maxTokensField =
      options.maxTokensField ?? (options.baseURL ? "max_tokens" : "max_completion_tokens");
    this.client = options.client;
  }

  async listModels(): Promise<ModelInfo[]> {
    return this.models.map((model) => structuredClone(model));
  }

  /** Created lazily so constructing the provider never needs credentials. */
  private getClient(): OpenAI {
    if (!this.client) {
      // Without a key of its own, another server gets a placeholder: the SDK would otherwise
      // send it OPENAI_API_KEY from the environment.
      const apiKey = this.apiKey ?? (this.baseURL ? "not-needed" : undefined);
      this.client = new OpenAI({
        ...(this.baseURL ? { baseURL: this.baseURL } : {}),
        ...(apiKey ? { apiKey } : {}),
      });
    }
    return this.client;
  }

  async *run(request: ModelRequest): AsyncIterable<ModelEvent> {
    const calls = new Map<number, PendingCall>();
    let usage: Usage | undefined;
    let finishReason: FinishReason = null;
    let refusalText = "";

    try {
      const tools = toChatTools(request.tools);
      const reasoning =
        request.effort &&
        this.models.find((model) => model.id === request.model)?.capabilities.reasoning;
      const stream = await this.getClient().chat.completions.create(
        {
          model: request.model,
          messages: toChatMessages(request.system, request.messages),
          ...(tools.length > 0 ? { tools } : {}),
          [this.maxTokensField]: request.maxOutputTokens,
          ...(reasoning && request.effort
            ? { reasoning_effort: toReasoningEffort(request.effort) }
            : {}),
          stream: true,
          stream_options: { include_usage: true },
        },
        request.signal ? { signal: request.signal } : undefined,
      );

      for await (const chunk of stream) {
        if (chunk.usage) usage = toUsage(chunk.usage);
        const choice = chunk.choices[0];
        if (!choice) continue;
        const delta = choice.delta;
        if (delta.content) yield { type: "text_delta", text: delta.content };
        if (delta.refusal) refusalText += delta.refusal;
        for (const fragment of delta.tool_calls ?? []) {
          let call = calls.get(fragment.index);
          if (!call) {
            call = { id: "", name: "", args: "" };
            calls.set(fragment.index, call);
          }
          if (fragment.id) call.id = fragment.id;
          if (fragment.function?.name) call.name += fragment.function.name;
          if (fragment.function?.arguments) call.args += fragment.function.arguments;
        }
        if (choice.finish_reason) finishReason = choice.finish_reason;
      }
    } catch (error) {
      if (usage) yield { type: "usage", usage };
      yield { type: "stop", reason: "error", detail: describeError(error, request.signal) };
      return;
    }

    const mapped = toStopReason(finishReason, calls.size > 0);
    if (refusalText && mapped.reason !== "error") {
      if (usage) yield { type: "usage", usage };
      yield { type: "stop", reason: "refusal", detail: refusalText };
      return;
    }

    // Tool calls are complete only when the turn ended on them; after a length cut or a
    // content filter their arguments may be partial, so they are not handed to the core.
    let callError: string | undefined;
    if (mapped.reason === "tool_use") {
      const ordered = [...calls.entries()].sort(([a], [b]) => a - b).map(([, call]) => call);
      for (const [position, call] of ordered.entries()) {
        const parsed = parseArguments(call.args);
        if (!parsed.ok) {
          callError ??= `tool ${call.name || "(unnamed)"} sent arguments that are not valid JSON: ${parsed.error}`;
          continue;
        }
        const part: ToolCallPart = {
          type: "tool_call",
          // Some local servers omit call ids; the core needs one to pair the result.
          id: call.id || `call_${position}`,
          name: call.name,
          input: parsed.value,
        };
        yield { type: "tool_call", call: part };
      }
    }

    if (usage) yield { type: "usage", usage };
    if (callError) {
      yield { type: "stop", reason: "error", detail: callError };
    } else {
      yield {
        type: "stop",
        reason: mapped.reason,
        ...(mapped.detail ? { detail: mapped.detail } : {}),
      };
    }
  }
}

/**
 * Chat Completions counts cached tokens inside prompt_tokens; the port (like Anthropic) counts
 * them separately, so they are subtracted to avoid charging them twice.
 */
function toUsage(raw: OpenAI.Completions.CompletionUsage): Usage {
  const cached = raw.prompt_tokens_details?.cached_tokens ?? 0;
  const written = raw.prompt_tokens_details?.cache_write_tokens;
  return {
    inputTokens: Math.max(0, raw.prompt_tokens - cached),
    outputTokens: raw.completion_tokens,
    ...(cached > 0 ? { cacheReadTokens: cached } : {}),
    ...(written ? { cacheWriteTokens: written } : {}),
  };
}

function parseArguments(args: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (args.trim() === "") return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(args) as unknown };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function describeError(error: unknown, signal: AbortSignal | undefined): string {
  if (error instanceof OpenAI.APIUserAbortError || signal?.aborted) return "aborted";
  if (error instanceof OpenAI.APIError) {
    return error.status === undefined ? error.message : `HTTP ${error.status}: ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}
