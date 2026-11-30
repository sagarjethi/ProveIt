import type { Message, ModelEvent, ToolCallPart } from "@mathsui/core";
import { describe, expect, it } from "vitest";
import { OpenAICompatProvider } from "./provider.js";

/**
 * Optional live check against a real OpenAI-compatible server. Runs only when
 * OPENAI_COMPAT_LIVE_BASEURL is set, for example http://localhost:11434/v1 for Ollama.
 * OPENAI_COMPAT_LIVE_MODEL names the model (default "qwen3:8b"); OPENAI_COMPAT_LIVE_APIKEY
 * is optional.
 */
const baseURL = process.env["OPENAI_COMPAT_LIVE_BASEURL"];
const model = process.env["OPENAI_COMPAT_LIVE_MODEL"] ?? "qwen3:8b";
const apiKey = process.env["OPENAI_COMPAT_LIVE_APIKEY"];

const addTool = {
  name: "add",
  description: "Add two integers and return the sum.",
  inputSchema: {
    type: "object",
    properties: { a: { type: "integer" }, b: { type: "integer" } },
    required: ["a", "b"],
  },
};

async function collect(events: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const out: ModelEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

describe.skipIf(!baseURL)("OpenAICompatProvider live", () => {
  it("runs a tool round trip", { timeout: 300_000 }, async () => {
    const provider = new OpenAICompatProvider({
      ...(baseURL ? { baseURL } : {}),
      ...(apiKey ? { apiKey } : {}),
      models: [
        {
          id: model,
          displayName: model,
          contextWindow: 32_768,
          maxOutputTokens: 4_096,
          capabilities: { toolCalling: true, streaming: true, reasoning: false },
          pricing: { inputPerMTok: 0, outputPerMTok: 0 },
        },
      ],
    });
    const messages: Message[] = [
      {
        role: "user",
        content: [
          { type: "text", text: "Use the add tool to compute 2 + 3, then state the result." },
        ],
      },
    ];
    const base = {
      model,
      system: "Use tools when asked.",
      tools: [addTool],
      maxOutputTokens: 4_000,
    };

    const first = await collect(provider.run({ ...base, messages }));
    expect(first.at(-1)).toMatchObject({ type: "stop", reason: "tool_use" });
    const calls = first.flatMap((event) => (event.type === "tool_call" ? [event.call] : []));
    const call = calls[0] as ToolCallPart;
    expect(call.name).toBe("add");

    messages.push({ role: "assistant", content: calls });
    messages.push({
      role: "user",
      content: [{ type: "tool_result", callId: call.id, content: "5", isError: false }],
    });

    const second = await collect(provider.run({ ...base, messages }));
    expect(second.at(-1)).toMatchObject({ type: "stop", reason: "end_turn" });
    const text = second
      .flatMap((event) => (event.type === "text_delta" ? [event.text] : []))
      .join("");
    expect(text).toContain("5");
  });
});
