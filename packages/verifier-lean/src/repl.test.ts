import { afterEach, describe, expect, it } from "vitest";
import { LeanRepl } from "./repl.js";

/** A stand-in for the REPL: answers each command, reports its environment, or stays silent on request. */
const FAKE = `
let text = "";
process.stdin.on("data", (chunk) => {
  text += chunk;
  let end;
  while ((end = text.indexOf("\\n\\n")) >= 0) {
    const { cmd } = JSON.parse(text.slice(0, end));
    text = text.slice(end + 2);
    if (cmd === "die") process.exit(3);
    if (cmd === "hang") continue;
    process.stdout.write(JSON.stringify({ env: 0, message: cmd === "env" ? JSON.stringify(process.env) : cmd }) + "\\n\\n");
  }
});
`;

describe("LeanRepl", () => {
  let repl: LeanRepl | undefined;
  const start = (command: readonly [string, ...string[]] = [process.execPath, "-e", FAKE]) =>
    (repl = new LeanRepl({ projectDir: process.cwd(), command }));
  afterEach(() => repl?.close());

  it("does not pass API keys to Lean", async () => {
    process.env["PROVEIT_TEST_API_KEY"] = "secret-value";
    try {
      const { message } = await start().send({ cmd: "env" });
      expect(message).toContain("PATH");
      expect(message).not.toContain("secret-value");
    } finally {
      delete process.env["PROVEIT_TEST_API_KEY"];
    }
  });

  it("answers again after a command timed out or crashed the process", async () => {
    const r = start();
    await expect(r.send({ cmd: "hang" }, 50)).rejects.toThrow(/timed out/);
    await expect(r.send({ cmd: "one" })).resolves.toMatchObject({ message: "one" });
    await expect(r.send({ cmd: "die" })).rejects.toThrow(/exited with code 3/);
    await expect(r.send({ cmd: "two" })).resolves.toMatchObject({ message: "two" });
  });

  it("reports a missing program instead of ending the server", async () => {
    await expect(start(["no-such-lean-program"]).send({ cmd: "x" })).rejects.toThrow(/Cannot start Lean/);
  });
});
