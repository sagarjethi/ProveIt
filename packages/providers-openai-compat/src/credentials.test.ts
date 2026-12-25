import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, it } from "vitest";
import { OpenAICompatProvider } from "./provider.js";

it("does not send OPENAI_API_KEY to another server", async () => {
  const seen: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    seen.push(req.headers.authorization);
    res.writeHead(200, { "content-type": "text/event-stream" }).end("data: [DONE]\n\n");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const before = process.env["OPENAI_API_KEY"];
  process.env["OPENAI_API_KEY"] = "sk-test-openai-only";
  try {
    const { port } = server.address() as AddressInfo;
    const provider = new OpenAICompatProvider({
      baseURL: `http://127.0.0.1:${port}/v1`,
      models: [{
        id: "m",
        displayName: "m",
        contextWindow: 1000,
        maxOutputTokens: 100,
        capabilities: { toolCalling: false, streaming: true, reasoning: false },
        pricing: { inputPerMTok: 0, outputPerMTok: 0 },
      }],
    });
    const run = provider.run({ model: "m", system: "", messages: [], tools: [], maxOutputTokens: 10 });
    // The empty stream may count as an error; only what was sent matters here.
    try {
      for await (const event of run) void event;
    } catch { /* see above */ }
    expect(seen).toEqual(["Bearer not-needed"]);
  } finally {
    if (before === undefined) delete process.env["OPENAI_API_KEY"];
    else process.env["OPENAI_API_KEY"] = before;
    await new Promise((resolve) => server.close(resolve));
  }
});
