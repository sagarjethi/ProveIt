import { describe, expect, it } from "vitest";
import { endOfPrefix, lint, lintScratch, mask } from "./source-policy.js";
import { splitStatement } from "./verifier.js";

describe("lint", () => {
  it("flags sorry and syntax tricks but ignores comments", () => {
    expect(lint("theorem t : True := by sorry")).toContain("sorry");
    expect(lint("notation \"x\" => 1")).toContain("syntax extension");
    expect(lint("-- sorry in a comment\ntheorem t : True := trivial")).toEqual([]);
  });
});

describe("source policy", () => {
  it.each([
    ["after a modifier", "private elab \"x\" : command => pure ()"],
    ["after open .. in", "open Nat in #eval 1"],
    ["hidden by a comment marker in a string", 'def a := "/-"\n#eval 1\ndef b := "-/"'],
    ["hidden by a line comment marker in a string", 'def a := "--" #eval 1'],
    ["hidden by a quote character", "def q := '\"'\n#eval 1\ndef r := '\"'"],
    ["hidden by a raw string", 'def q := r"\\"\n#eval 1\ndef r := "x"'],
    ["as a tactic", "theorem t : True := by run_tac pure ()"],
    ["at load", "initialize pure ()"],
    ["as a simproc", "simproc foo (1) := fun _ => return .continue"],
    ["to read a file", 'def s := include_str "../.env"'],
  ])("refuses code that runs %s", (_, source) => {
    expect(lint(source)).not.toEqual([]);
    expect(lintScratch(source)).not.toEqual([]);
  });

  it("allows what honest proofs and scratch work use", () => {
    expect(lint("@[simp] theorem t (s : Finset Nat) : #s = #s := rfl\nset_option maxHeartbeats 400000 in\n#check t")).toEqual([]);
    expect(lint("/- a /- nested -/ sorry -/ theorem t : True := trivial")).toEqual([]);
    expect(lintScratch("example : 1 = 1 := by sorry\n#check Nat")).toEqual([]);
  });

  it("masks without moving anything", () => {
    const source = 'def a := "x -- y" -- note\n/- b\n c -/ def d := 1';
    expect(mask(source)).toHaveLength(source.length);
    expect(mask(source).split("\n")).toHaveLength(3);
  });

  it("finds the end of the statement's definitions", () => {
    expect(endOfPrefix("def  f := 1 -- one\ntheorem x", "def f := 1")).toBe(11);
    expect(endOfPrefix("def f := 2\ntheorem x", "def f := 1")).toBeUndefined();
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
