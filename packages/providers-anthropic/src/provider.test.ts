import type Anthropic from "@anthropic-ai/sdk";
import { MessageStream } from "@anthropic-ai/sdk/lib/MessageStream";
import type { Message, ModelEvent, ModelRequest } from "@mathsui/core";
import { describe, expect, it } from "vitest";
import { AnthropicProvider } from "./provider.js";

/**
 * Fake client: records each request body and answers with a scripted raw event stream,
 * parsed by the SDK's real MessageStream so accumulation behaves exactly as in production.
 */
function fakeClient(script: Anthropic.RawMessageStreamEvent[][]) {
  const requests: Anthropic.MessageStreamParams[] = [];
  const client = {
    messages: {
      stream(body: Anthropic.MessageStreamParams) {
        requests.push(structuredClone(body));
        const events = script[requests.length - 1];
        if (!events) throw new Error("script exhausted");
        const lines = events.map((event) => JSON.stringify(event) + "\n").join("");
        const readable = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(lines));
            controller.close();
          },
        });
        return MessageStream.fromReadableStream(readable);
      },
    },
  };
  return { client: client as unknown as Anthropic, requests };
}

function messageStart(usage: Partial<Anthropic.Usage> = {}): Anthropic.RawMessageStreamEvent {
  return {
    type: "message_start",
    message: {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [],
      stop_reason: null,
      stop_sequence: null,
      stop_details: null,
      usage: {
        input_tokens: 10,
        output_tokens: 1,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: null,
        ...usage,
      },
    } as unknown as Anthropic.Message,
  };
}

function messageDelta(
  stop_reason: Anthropic.StopReason,
  usage: Partial<Anthropic.MessageDeltaUsage> = {},
  stop_details: Anthropic.RefusalStopDetails | null = null,
): Anthropic.RawMessageStreamEvent {
  return {
    type: "message_delta",
    delta: { stop_reason, stop_sequence: null, stop_details, container: null },
    usage: {
      input_tokens: null,
      output_tokens: 42,
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
      ...usage,
    },
  } as unknown as Anthropic.RawMessageStreamEvent;
}

const stop: Anthropic.RawMessageStreamEvent = { type: "message_stop" };

function textBlock(index: number, ...chunks: string[]): Anthropic.RawMessageStreamEvent[] {
  return [
    {
      type: "content_block_start",
      index,
      content_block: { type: "text", text: "", citations: null },
    },
    ...chunks.map((text): Anthropic.RawMessageStreamEvent => ({
      type: "content_block_delta",
      index,
      delta: { type: "text_delta", text },
    })),
    { type: "content_block_stop", index },
  ] as Anthropic.RawMessageStreamEvent[];
}

function thinkingBlock(
  index: number,
  thinking: string,
  signature: string,
): Anthropic.RawMessageStreamEvent[] {
  return [
    {
      type: "content_block_start",
      index,
      content_block: { type: "thinking", thinking: "", signature: "" },
    },
    { type: "content_block_delta", index, delta: { type: "thinking_delta", thinking } },
    { type: "content_block_delta", index, delta: { type: "signature_delta", signature } },
    { type: "content_block_stop", index },
  ];
}

function toolBlock(
  index: number,
  id: string,
  name: string,
  ...fragments: string[]
): Anthropic.RawMessageStreamEvent[] {
  return [
    {
      type: "content_block_start",
      index,
      content_block: { type: "tool_use", id, name, input: {}, caller: { type: "direct" } },
    },
    ...fragments.map((partial_json): Anthropic.RawMessageStreamEvent => ({
      type: "content_block_delta",
      index,
      delta: { type: "input_json_delta", partial_json },
    })),
    { type: "content_block_stop", index },
  ] as Anthropic.RawMessageStreamEvent[];
}

function request(overrides: Partial<ModelRequest> = {}): ModelRequest {
  return {
    model: "claude-opus-5-5",
    system: "You are a prover.",
    messages: [{ role: "user", content: [{ type: "text", text: "Prove 1 + 1 = 2." }] }],
    tools: [],
    maxOutputTokens: 16_000,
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

describe("AnthropicProvider conformance", () => {
  it("streams a plain text turn and builds the request the skill prescribes", async () => {
    const { client, requests } = fakeClient([
      [messageStart(), ...textBlock(0, "It ", "is ", "rfl."), messageDelta("end_turn"), stop],
    ]);
    const provider = new AnthropicProvider({ client });
    const events = await collect(provider.run(request({ effort: "high" })));

    expect(events).toEqual([
      { type: "text_delta", text: "It " },
      { type: "text_delta", text: "is " },
      { type: "text_delta", text: "rfl." },
      { type: "usage", usage: { inputTokens: 10, outputTokens: 42 } },
      { type: "stop", reason: "end_turn" },
    ]);
    expect(requests[0]).toEqual({
      model: "claude-opus-5-5",
      max_tokens: 16_000,
      system: "You are a prover.",
      messages: [{ role: "user", content: [{ type: "text", text: "Prove 1 + 1 = 2." }] }],
      thinking: { type: "adaptive" },
      output_config: { effort: "high" },
    });
  });

  it("omits output_config when no effort is given and never sends budget_tokens or tool_choice", async () => {
    const { client, requests } = fakeClient([
      [messageStart(), ...textBlock(0, "ok"), messageDelta("end_turn"), stop],
    ]);
    await collect(new AnthropicProvider({ client }).run(request()));
    const body = requests[0] as unknown as Record<string, unknown>;
    expect(body).not.toHaveProperty("output_config");
    expect(body).not.toHaveProperty("tool_choice");
    expect(JSON.stringify(body)).not.toContain("budget_tokens");
  });

  it("emits a tool call whose arguments stream in fragments, plus thinking as an opaque part", async () => {
    const { client, requests } = fakeClient([
      [
        messageStart(),
        ...thinkingBlock(0, "", "sig-abc"),
        ...textBlock(1, "Checking."),
        ...toolBlock(
          2,
          "toolu_1",
          "lean_check",
          '{"sou',
          'rce": "theorem t : 1 + 1 = 2 := ',
          'by rfl"}',
        ),
        messageDelta("tool_use"),
        stop,
      ],
    ]);
    const provider = new AnthropicProvider({ client });
    const events = await collect(provider.run(request({ tools: [leanCheck] })));

    expect(events).toEqual([
      {
        type: "opaque",
        part: {
          type: "opaque",
          provider: "anthropic",
          data: { type: "thinking", thinking: "", signature: "sig-abc" },
        },
      },
      { type: "text_delta", text: "Checking." },
      {
        type: "tool_call",
        call: {
          type: "tool_call",
          id: "toolu_1",
          name: "lean_check",
          input: { source: "theorem t : 1 + 1 = 2 := by rfl" },
        },
      },
      { type: "usage", usage: { inputTokens: 10, outputTokens: 42 } },
      { type: "stop", reason: "tool_use" },
    ]);
    expect(requests[0]?.tools).toEqual([
      {
        name: "lean_check",
        description: "Compile a Lean file",
        input_schema: leanCheck.inputSchema,
        eager_input_streaming: true,
      },
    ]);
  });

  it("treats a tool with no streamed input as an empty object", async () => {
    const { client } = fakeClient([
      [messageStart(), ...toolBlock(0, "toolu_2", "board_read"), messageDelta("tool_use"), stop],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events[0]).toEqual({
      type: "tool_call",
      call: { type: "tool_call", id: "toolu_2", name: "board_read", input: {} },
    });
  });

  it("replays a conversation with thinking, a tool call and its results unchanged", async () => {
    const thinking = { type: "thinking", thinking: "", signature: "sig-abc" };
    const history: Message[] = [
      { role: "user", content: [{ type: "text", text: "Prove it." }] },
      {
        role: "assistant",
        content: [
          { type: "opaque", provider: "anthropic", data: thinking },
          { type: "opaque", provider: "openai-compat", data: { reasoning: "dropped" } },
          { type: "text", text: "Checking both." },
          { type: "tool_call", id: "toolu_1", name: "lean_check", input: { source: "a" } },
          { type: "tool_call", id: "toolu_2", name: "lean_check", input: { source: "b" } },
        ],
      },
      {
        role: "user",
        content: [{ type: "tool_result", callId: "toolu_1", content: "ok", isError: false }],
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Hint: try simp." },
          { type: "tool_result", callId: "toolu_2", content: "unsolved goals", isError: true },
        ],
      },
    ];
    const { client, requests } = fakeClient([
      [messageStart(), ...textBlock(0, "Done."), messageDelta("end_turn"), stop],
    ]);
    await collect(new AnthropicProvider({ client }).run(request({ messages: history })));

    expect(requests[0]?.messages).toEqual([
      { role: "user", content: [{ type: "text", text: "Prove it." }] },
      {
        role: "assistant",
        content: [
          thinking,
          { type: "text", text: "Checking both." },
          { type: "tool_use", id: "toolu_1", name: "lean_check", input: { source: "a" } },
          { type: "tool_use", id: "toolu_2", name: "lean_check", input: { source: "b" } },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_1", content: "ok", is_error: false },
          {
            type: "tool_result",
            tool_use_id: "toolu_2",
            content: "unsolved goals",
            is_error: true,
          },
          { type: "text", text: "Hint: try simp." },
        ],
      },
    ]);
  });

  it("maps usage including cache read and cache write tokens", async () => {
    const { client } = fakeClient([
      [
        messageStart({
          input_tokens: 120,
          cache_read_input_tokens: 5000,
          cache_creation_input_tokens: 800,
        }),
        ...textBlock(0, "x"),
        messageDelta("end_turn", {
          output_tokens: 77,
          input_tokens: 120,
          cache_read_input_tokens: 5000,
          cache_creation_input_tokens: 800,
        }),
        stop,
      ],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events).toContainEqual({
      type: "usage",
      usage: { inputTokens: 120, outputTokens: 77, cacheReadTokens: 5000, cacheWriteTokens: 800 },
    });
  });

  it("maps a refusal with its category and explanation", async () => {
    const { client } = fakeClient([
      [
        messageStart(),
        messageDelta("refusal", {}, { type: "refusal", category: "bio", explanation: "Declined." }),
        stop,
      ],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events.at(-1)).toEqual({
      type: "stop",
      reason: "refusal",
      detail: "category bio: Declined.",
    });
  });

  it("reports a refusal, not a JSON error, when the refusal cuts a tool input off", async () => {
    const { client } = fakeClient([
      [
        messageStart(),
        ...toolBlock(0, "toolu_1", "lean_check", '{"source": "theo'),
        messageDelta("refusal"),
        stop,
      ],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events.filter((event) => event.type === "tool_call")).toEqual([]);
    expect(events.at(-1)).toEqual({ type: "stop", reason: "refusal" });
  });

  it("maps max_tokens", async () => {
    const { client } = fakeClient([
      [messageStart(), ...textBlock(0, "cut"), messageDelta("max_tokens"), stop],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events.at(-1)).toEqual({ type: "stop", reason: "max_tokens" });
  });

  it("stops with an error when a completed tool input is not valid JSON", async () => {
    const { client } = fakeClient([
      [
        messageStart(),
        ...toolBlock(0, "toolu_1", "lean_check", '{"source": "a"'),
        messageDelta("tool_use"),
        stop,
      ],
    ]);
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events.filter((event) => event.type === "tool_call")).toEqual([]);
    const last = events.at(-1);
    expect(last).toMatchObject({ type: "stop", reason: "error" });
    expect(last?.type === "stop" ? last.detail : "").toContain("lean_check");
  });

  it("turns a client failure into a stop with reason error", async () => {
    const client = {
      messages: {
        stream() {
          throw new Error("boom");
        },
      },
    } as unknown as Anthropic;
    const events = await collect(new AnthropicProvider({ client }).run(request()));
    expect(events).toEqual([{ type: "stop", reason: "error", detail: "boom" }]);
  });

  it("lists the static model table", async () => {
    const models = await new AnthropicProvider({ client: fakeClient([]).client }).listModels();
    expect(models.map((model) => model.id)).toEqual([
      "claude-opus-5-5",
      "claude-sonnet-5-5",
      "claude-haiku-5-5",
      "claude-fable-5-2",
    ]);
    const opus = models[0];
    expect(opus?.pricing).toEqual({ inputPerMTok: 4, outputPerMTok: 20, cacheReadPerMTok: 0.2 });
    expect(opus?.contextWindow).toBe(1_000_000);
    expect(opus?.maxOutputTokens).toBe(128_000);
    expect(opus?.capabilities).toEqual({ toolCalling: true, streaming: true, reasoning: true });
  });
});
