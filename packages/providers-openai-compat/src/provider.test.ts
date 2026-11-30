import type OpenAI from "openai";
import type { Message, ModelEvent, ModelInfo, ModelRequest } from "@mathsui/core";
import { describe, expect, it } from "vitest";
import { OpenAICompatProvider } from "./provider.js";

type Chunk = OpenAI.Chat.Completions.ChatCompletionChunk;
type Delta = Chunk["choices"][number]["delta"];
type Finish = Chunk["choices"][number]["finish_reason"];

/** Fake client: records each request body and answers with a scripted chunk stream. */
function fakeClient(script: Chunk[][]) {
  const requests: Record<string, unknown>[] = [];
  const client = {
    chat: {
      completions: {
        async create(body: Record<string, unknown>) {
          requests.push(structuredClone(body));
          const chunks = script[requests.length - 1];
          if (!chunks) throw new Error("script exhausted");
          return (async function* () {
            for (const chunk of chunks) yield chunk;
          })();
        },
      },
    },
  };
  return { client: client as unknown as OpenAI, requests };
}

function chunk(delta: Delta, finish_reason: Finish = null): Chunk {
  return {
    id: "chatcmpl-1",
    object: "chat.completion.chunk",
    created: 0,
    model: "m",
    choices: [{ index: 0, delta, finish_reason }],
  };
}

function usageChunk(usage: OpenAI.Completions.CompletionUsage): Chunk {
  return {
    id: "chatcmpl-1",
    object: "chat.completion.chunk",
    created: 0,
    model: "m",
    choices: [],
    usage,
  };
}

const MODEL: ModelInfo = {
  id: "qwen3:8b",
  displayName: "Qwen3 8B (local)",
  contextWindow: 32_768,
  maxOutputTokens: 8_192,
  capabilities: { toolCalling: true, streaming: true, reasoning: true },
  pricing: { inputPerMTok: 0, outputPerMTok: 0 },
};

function provider(client: OpenAI, extra: { baseURL?: string } = {}) {
  return new OpenAICompatProvider({ models: [MODEL], client, ...extra });
}

function request(overrides: Partial<ModelRequest> = {}): ModelRequest {
  return {
    model: "qwen3:8b",
    system: "You are a prover.",
    messages: [{ role: "user", content: [{ type: "text", text: "Prove 1 + 1 = 2." }] }],
    tools: [],
    maxOutputTokens: 4_000,
    ...overrides,
  };
}

async function collect(events: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const out: ModelEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

const leanCheck = {
  name: "lean_check",
  description: "Compile a Lean file",
  inputSchema: { type: "object", properties: { source: { type: "string" } }, required: ["source"] },
};

describe("OpenAICompatProvider conformance", () => {
  it("streams a plain text turn and requests usage", async () => {
    const { client, requests } = fakeClient([
      [
        chunk({ role: "assistant", content: "It " }),
        chunk({ content: "is rfl." }),
        chunk({}, "stop"),
      ],
    ]);
    const events = await collect(provider(client).run(request({ effort: "max" })));

    expect(events).toEqual([
      { type: "text_delta", text: "It " },
      { type: "text_delta", text: "is rfl." },
      { type: "stop", reason: "end_turn" },
    ]);
    expect(requests[0]).toEqual({
      model: "qwen3:8b",
      messages: [
        { role: "system", content: "You are a prover." },
        { role: "user", content: "Prove 1 + 1 = 2." },
      ],
      max_completion_tokens: 4_000,
      reasoning_effort: "high",
      stream: true,
      stream_options: { include_usage: true },
    });
  });

  it("uses max_tokens for a custom baseURL and skips reasoning_effort for non-reasoning models", async () => {
    const { client, requests } = fakeClient([[chunk({ content: "ok" }, "stop")]]);
    const plain = new OpenAICompatProvider({
      models: [{ ...MODEL, capabilities: { ...MODEL.capabilities, reasoning: false } }],
      baseURL: "http://localhost:11434/v1",
      client,
    });
    await collect(plain.run(request({ effort: "low" })));
    expect(requests[0]).toMatchObject({ max_tokens: 4_000 });
    expect(requests[0]).not.toHaveProperty("max_completion_tokens");
    expect(requests[0]).not.toHaveProperty("reasoning_effort");
  });

  it("accumulates tool call arguments streamed in fragments, per index", async () => {
    const { client, requests } = fakeClient([
      [
        chunk({ role: "assistant", content: "Checking." }),
        chunk({
          tool_calls: [
            {
              index: 0,
              id: "call_a",
              type: "function",
              function: { name: "lean_check", arguments: "" },
            },
          ],
        }),
        chunk({ tool_calls: [{ index: 0, function: { arguments: '{"sou' } }] }),
        chunk({
          tool_calls: [
            {
              index: 1,
              id: "call_b",
              type: "function",
              function: { name: "lean_check", arguments: '{"source"' },
            },
          ],
        }),
        chunk({ tool_calls: [{ index: 0, function: { arguments: 'rce": "a"}' } }] }),
        chunk({ tool_calls: [{ index: 1, function: { arguments: ': "b"}' } }] }),
        chunk({}, "tool_calls"),
      ],
    ]);
    const events = await collect(provider(client).run(request({ tools: [leanCheck] })));

    expect(events).toEqual([
      { type: "text_delta", text: "Checking." },
      {
        type: "tool_call",
        call: { type: "tool_call", id: "call_a", name: "lean_check", input: { source: "a" } },
      },
      {
        type: "tool_call",
        call: { type: "tool_call", id: "call_b", name: "lean_check", input: { source: "b" } },
      },
      { type: "stop", reason: "tool_use" },
    ]);
    expect(requests[0]?.["tools"]).toEqual([
      {
        type: "function",
        function: {
          name: "lean_check",
          description: "Compile a Lean file",
          parameters: leanCheck.inputSchema,
        },
      },
    ]);
  });

  it("treats finish_reason stop with tool calls as tool_use", async () => {
    const { client } = fakeClient([
      [
        chunk({
          tool_calls: [
            {
              index: 0,
              id: "call_a",
              type: "function",
              function: { name: "board_read", arguments: "{}" },
            },
          ],
        }),
        chunk({}, "stop"),
      ],
    ]);
    const events = await collect(provider(client).run(request()));
    expect(events.at(-1)).toEqual({ type: "stop", reason: "tool_use" });
  });

  it("stops with an error when tool arguments are not valid JSON", async () => {
    const { client } = fakeClient([
      [
        chunk({
          tool_calls: [
            {
              index: 0,
              id: "call_a",
              type: "function",
              function: { name: "lean_check", arguments: '{"source": ' },
            },
          ],
        }),
        chunk({}, "tool_calls"),
      ],
    ]);
    const events = await collect(provider(client).run(request()));
    expect(events.filter((event) => event.type === "tool_call")).toEqual([]);
    expect(events.at(-1)).toMatchObject({ type: "stop", reason: "error" });
  });

  it("replays a conversation with a tool call and its results, dropping opaque parts", async () => {
    const history: Message[] = [
      { role: "user", content: [{ type: "text", text: "Prove it." }] },
      {
        role: "assistant",
        content: [
          {
            type: "opaque",
            provider: "anthropic",
            data: { type: "thinking", thinking: "", signature: "s" },
          },
          { type: "text", text: "Checking both." },
          { type: "tool_call", id: "call_a", name: "lean_check", input: { source: "a" } },
          { type: "tool_call", id: "call_b", name: "lean_check", input: { source: "b" } },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", callId: "call_a", content: "ok", isError: false },
          { type: "tool_result", callId: "call_b", content: "unsolved goals", isError: true },
        ],
      },
    ];
    const { client, requests } = fakeClient([[chunk({ content: "Done." }, "stop")]]);
    await collect(provider(client).run(request({ system: "", messages: history })));

    expect(requests[0]?.["messages"]).toEqual([
      { role: "user", content: "Prove it." },
      {
        role: "assistant",
        content: "Checking both.",
        tool_calls: [
          {
            id: "call_a",
            type: "function",
            function: { name: "lean_check", arguments: '{"source":"a"}' },
          },
          {
            id: "call_b",
            type: "function",
            function: { name: "lean_check", arguments: '{"source":"b"}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call_a", content: "ok" },
      { role: "tool", tool_call_id: "call_b", content: "Error: unsolved goals" },
    ]);
    expect(JSON.stringify(requests[0])).not.toContain("signature");
  });

  it("maps usage from the final chunk, splitting out cached tokens", async () => {
    const { client } = fakeClient([
      [
        chunk({ content: "x" }, "stop"),
        usageChunk({
          prompt_tokens: 1_000,
          completion_tokens: 50,
          total_tokens: 1_050,
          prompt_tokens_details: { cached_tokens: 800 },
        }),
      ],
    ]);
    const events = await collect(provider(client).run(request()));
    expect(events.slice(-2)).toEqual([
      { type: "usage", usage: { inputTokens: 200, outputTokens: 50, cacheReadTokens: 800 } },
      { type: "stop", reason: "end_turn" },
    ]);
  });

  it("maps content_filter to refusal and length to max_tokens, dropping partial tool calls", async () => {
    const filtered = fakeClient([[chunk({ content: "I" }, "content_filter")]]);
    expect((await collect(provider(filtered.client).run(request()))).at(-1)).toEqual({
      type: "stop",
      reason: "refusal",
      detail: "content_filter",
    });

    const cut = fakeClient([
      [
        chunk({
          tool_calls: [
            {
              index: 0,
              id: "call_a",
              type: "function",
              function: { name: "lean_check", arguments: '{"so' },
            },
          ],
        }),
        chunk({}, "length"),
      ],
    ]);
    const events = await collect(provider(cut.client).run(request()));
    expect(events).toEqual([{ type: "stop", reason: "max_tokens" }]);
  });

  it("maps an explicit refusal message to refusal", async () => {
    const { client } = fakeClient([
      [chunk({ refusal: "I can't help with that." }), chunk({}, "stop")],
    ]);
    const events = await collect(provider(client).run(request()));
    expect(events.at(-1)).toEqual({
      type: "stop",
      reason: "refusal",
      detail: "I can't help with that.",
    });
  });

  it("turns a client failure into a stop with reason error", async () => {
    const client = {
      chat: {
        completions: {
          async create() {
            throw new Error("connection refused");
          },
        },
      },
    } as unknown as OpenAI;
    const events = await collect(provider(client).run(request()));
    expect(events).toEqual([{ type: "stop", reason: "error", detail: "connection refused" }]);
  });

  it("lists the configured models and uses the configured id", async () => {
    const p = new OpenAICompatProvider({
      id: "ollama",
      models: [MODEL],
      client: fakeClient([]).client,
    });
    expect(p.id).toBe("ollama");
    expect(await p.listModels()).toEqual([MODEL]);
  });
});
