import { describe, expect, it } from "vitest";
import { z } from "zod";
import { defineTool, runTool, toToolSpec } from "./tool.js";

const echo = defineTool({
  name: "echo",
  description: "Echo text",
  input: z.object({ text: z.string() }),
  run: async ({ text }) => ({ content: text, isError: false }),
});

const ctx = { runId: "r", agentId: "a" };

describe("tools", () => {
  it("exports JSON Schema without $schema", () => {
    const spec = toToolSpec(echo);
    expect(spec.inputSchema["$schema"]).toBeUndefined();
    expect(spec.inputSchema["type"]).toBe("object");
  });

  it("returns an error result for invalid input instead of throwing", async () => {
    const result = await runTool(echo, { text: 1 }, ctx);
    expect(result.isError).toBe(true);
  });

  it("runs valid input", async () => {
    expect(await runTool(echo, { text: "hi" }, ctx)).toEqual({ content: "hi", isError: false });
  });
});
