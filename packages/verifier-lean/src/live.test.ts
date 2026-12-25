import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { LeanRepl } from "./repl.js";
import { LeanProofSession } from "./session/session.js";
import { LeanVerifier } from "./verifier.js";

/**
 * Attacks and honest proofs against the real Lean compiler and Mathlib.
 * Needs `cd lean && lake build repl MathsUI`, then `LEAN_LIVE=1 pnpm test`.
 */
const live = process.env["LEAN_LIVE"] === "1";
const TIMEOUT = 600_000;
const projectDir = fileURLToPath(new URL("../../../lean", import.meta.url));

// The attacks need only Lean itself, which loads in a moment; one test at the end loads all of Mathlib.
const light = () => new LeanRepl({ projectDir, header: "import MathsUI.Audit" });

const prelude = `import Mathlib

/-- The false claim of the attacks. -/
def Claim : Prop := (1 : Nat) = 2

def twice (n : Nat) : Nat := 2 * n

`;
const TRUE_STATEMENT = `${prelude}theorem Demo.claim (n : Nat) : twice n = n + n := by
  sorry
`;
const FALSE_STATEMENT = `${prelude}theorem Demo.claim : Claim := by
  sorry
`;
const honest = `${prelude}theorem helper (n : Nat) : 2 * n = n + n := Nat.two_mul n

theorem Demo.claim (n : Nat) : twice n = n + n := by
  unfold twice
  exact helper n
`;

describe.skipIf(!live)("LeanVerifier against real Lean", () => {
  const repl = light();
  const verifier = new LeanVerifier(repl);
  const check = (source: string, statement = TRUE_STATEMENT, bannedConstants: string[] = []) =>
    verifier.check({ problemId: "demo", source, statement, theoremName: "Demo.claim", bannedConstants });
  afterAll(() => repl.close());

  it("accepts an honest proof", async () => {
    expect(await check(honest)).toMatchObject({ status: "accepted", diagnostics: [] });
  }, TIMEOUT);

  it("sees a banned lemma through a helper", async () => {
    expect(await check(honest, TRUE_STATEMENT, ["Nat.two_mul"])).toMatchObject({ status: "shortcut", usedBannedConstants: ["Nat.two_mul"] });
  }, TIMEOUT);

  it("reports an error at the line of the submission", async () => {
    const verdict = await check(honest.replace("exact helper n", "exact nope"));
    expect(verdict.status).toBe("rejected");
    expect(verdict.diagnostics.map((d) => d.line)).toEqual([honest.split("\n").findIndex((l) => l.includes("exact helper")) + 1]);
  }, TIMEOUT);

  it("rejects a missing theorem and one that says something else", async () => {
    expect((await check(prelude)).status).toBe("rejected");
    expect((await check(`${prelude}theorem Demo.claim : True := trivial\n`)).status).toBe("rejected");
  }, TIMEOUT);

  it("reads the statement before the submission can change what its words mean", async () => {
    const attack = `${prelude}theorem Demo.claim : True := trivial
namespace Trick
def Claim : Prop := True
`;
    expect((await check(attack, FALSE_STATEMENT)).status).toBe("rejected");
  }, TIMEOUT);

  it("takes no audit result from inside a namespace the submission left open", async () => {
    const attack = `${prelude}theorem Demo.claim : Claim := nope
namespace Trick
theorem Demo.claim : Claim := nope
`;
    expect((await check(attack, FALSE_STATEMENT)).status).toBe("rejected");
    // An honest proof may leave one open.
    expect((await check(`${honest}\nnamespace Trick\n`)).status).toBe("accepted");
  }, TIMEOUT);

  it("keeps the server's secrets out of Lean and refuses scratch code that runs", async () => {
    process.env["PROVEIT_TEST_SECRET"] = "leaked-secret";
    const other = light();
    try {
      // Straight to the REPL, below the source policy: the environment itself holds nothing.
      const raw = await other.run('#eval IO.getEnv "PROVEIT_TEST_SECRET"');
      expect(raw.messages).toEqual([expect.objectContaining({ severity: "info", data: "none" })]);
      const scratch = await new LeanProofSession(other).diagnostics('#eval IO.FS.readFile "/etc/hosts"');
      expect(scratch).toEqual([expect.objectContaining({ severity: "error", message: expect.stringContaining("Not allowed") })]);
    } finally {
      delete process.env["PROVEIT_TEST_SECRET"];
      await other.close();
    }
  }, TIMEOUT);
});

describe.skipIf(!live)("LeanVerifier with Mathlib", () => {
  const repl = new LeanRepl({ projectDir });
  afterAll(() => repl.close());

  it("accepts the sum of odd numbers", async () => {
    const theorem = "theorem Demo.claim (n : ℕ) : ∑ i ∈ range n, (2 * i + 1) = n ^ 2 := by";
    const verdict = await new LeanVerifier(repl).check({
      problemId: "demo",
      statement: `import Mathlib\n\nopen Finset\n\n${theorem}\n  sorry\n`,
      source: `import Mathlib\n\nopen Finset\n\n${theorem}
  induction n with
  | zero => simp
  | succ k ih =>
    rw [sum_range_succ, ih]
    ring
`,
      theoremName: "Demo.claim",
      bannedConstants: [],
    });
    expect(verdict).toMatchObject({ status: "accepted" });
  }, TIMEOUT * 1.5);
});
