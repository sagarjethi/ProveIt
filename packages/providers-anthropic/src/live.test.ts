import type { Message, ModelEvent, ToolCallPart } from "@mathsui/core";
import { describe, expect, it } from "vitest";
import { AnthropicProvider } from "./provider.js";

/**
 * Optional live check against the real API. Runs only with ANTHROPIC_LIVE=1
 * (credentials resolve the SDK's default way). Model can be overridden with ANTHROPIC_LIVE_MODEL.
 */
const live = process.env["ANTHROPIC_LIVE"] === "1";
const model = process.env["ANTHROPIC_LIVE_MODEL"] ?? "claude-haiku-5-5";

const addTool = {
  name: "add",
  description: "Add two integers and return the sum.",
  inputSchema: {
    type: "object",
    properties: { a: { type: "integer" }, b: { type: "integer" } },
    required: ["a", "b"],
    additionalProperties: false,
  },
};

async function collect(events: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const out: ModelEvent[] = [];
  for await (const event of events) out.push(event);
  return out;
}

describe.skipIf(!live)("AnthropicProvider live", () => {
  it("runs a tool round trip and replays thinking blocks", { timeout: 120_000 }, async () => {
    const provider = new AnthropicProvider();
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
      effort: "low" as const,
    };

    const first = await collect(provider.run({ ...base, messages }));
    const calls = first.flatMap((event) => (event.type === "tool_call" ? [event.call] : []));
    expect(first.at(-1)).toMatchObject({ type: "stop", reason: "tool_use" });
    expect(first.some((event) => event.type === "usage")).toBe(true);
    const call = calls[0] as ToolCallPart;
    expect(call.name).toBe("add");

    messages.push({
      role: "assistant",
      content: [
        ...first.flatMap((event) => (event.type === "opaque" ? [event.part] : [])),
        ...calls,
      ],
    });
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
