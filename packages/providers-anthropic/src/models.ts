import type { ModelInfo } from "@mathsui/core";

const CONTEXT_WINDOW = 1_000_000;
const MAX_OUTPUT_TOKENS = 128_000;
const CAPABILITIES = { toolCalling: true, streaming: true, reasoning: true } as const;

function model(id: string, displayName: string, pricing: ModelInfo["pricing"]): ModelInfo {
  return {
    id,
    displayName,
    contextWindow: CONTEXT_WINDOW,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    capabilities: { ...CAPABILITIES },
    pricing,
  };
}

/** Static catalogue of the Claude models this adapter offers (prices in USD per million tokens). */
export const ANTHROPIC_MODELS: readonly ModelInfo[] = [
  model("claude-opus-5-5", "Claude Opus 5.5", {
    inputPerMTok: 4,
    outputPerMTok: 20,
    cacheReadPerMTok: 0.2,
  }),
  model("claude-sonnet-5-5", "Claude Sonnet 5.5", {
    inputPerMTok: 2,
    outputPerMTok: 10,
    cacheReadPerMTok: 0.1,
  }),
  model("claude-haiku-5-5", "Claude Haiku 5.5", { inputPerMTok: 0.1, outputPerMTok: 0.5 }),
  model("claude-fable-5-2", "Claude Fable 5.2", {
    inputPerMTok: 8,
    outputPerMTok: 40,
    cacheReadPerMTok: 0.2,
  }),
];
