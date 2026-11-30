import { describe, expect, it } from "vitest";
import { lint, splitStatement } from "./verifier.js";

describe("lint", () => {
  it("flags sorry and syntax tricks but ignores comments", () => {
    expect(lint("theorem t : True := by sorry")).toContain("sorry");
    expect(lint("notation \"x\" => 1")).toContain("syntax extension");
    expect(lint("-- sorry in a comment\ntheorem t : True := trivial")).toEqual([]);
  });
});

describe("splitStatement", () => {
  it("separates prelude, name and signature", () => {
    const s = splitStatement("import Mathlib\n\ndef f := 1\n\ntheorem A.b (n : Nat) : f = 1 := by\n  sorry\n", "A.b");
    expect(s).toEqual({ prelude: "def f := 1", name: "A.b", signature: "(n : Nat) : f = 1" });
  });

  it("rejects a statement without the sorry hole", () => {
    expect(() => splitStatement("theorem A.b : True := trivial", "A.b")).toThrow();
  });
});
