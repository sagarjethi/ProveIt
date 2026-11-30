import { describe, expect, it } from "vitest";
import { PROBLEMS } from "./catalog";
import { parseNarrative } from "./narrative";

const minimal = `# Title

## hook
A hook.

## beat: one
Caption one.
Body line.

## claim
For every n, a thing holds.

## assumptions
- First.
- Second.

## break-it
Try it.

## honesty
Lean checks all of them.

## handoff
The Lean proof does it.
`;

describe("parseNarrative", () => {
  it("parses a minimal narrative", () => {
    const n = parseNarrative(minimal);
    expect(n.title).toBe("Title");
    expect(n.beats).toEqual([{ id: "one", caption: "Caption one.", body: ["Body line."] }]);
    expect(n.claim).toBe("For every n, a thing holds.");
    expect(n.assumptions).toEqual(["First.", "Second."]);
    expect(n.resources).toEqual([]);
  });

  it("parses resources, including a link with brackets in it", () => {
    const n = parseNarrative(
      minimal + "\n## resources\n- [Valence](https://en.wikipedia.org/wiki/Valence_(chemistry)): how atoms bond.\n- [Lean](https://lean-lang.org/): the prover.\n",
    );
    expect(n.resources).toEqual([
      { title: "Valence", url: "https://en.wikipedia.org/wiki/Valence_(chemistry)", note: "how atoms bond." },
      { title: "Lean", url: "https://lean-lang.org/", note: "the prover." },
    ]);
    expect(() => parseNarrative(minimal + "\n## resources\n- just text\n")).toThrow(/Resources/);
  });

  it("fails loudly on malformed input", () => {
    expect(() => parseNarrative(minimal.replace("# Title", ""))).toThrow();
    expect(() => parseNarrative(minimal.replace("## claim", "## klaim"))).toThrow(/claim/);
    expect(() => parseNarrative(minimal.replace("- First.", "First."))).toThrow(/bullet/);
    expect(() => parseNarrative(minimal.replace("## beat: one", "## beat: One!"))).toThrow(/beat id/);
    expect(() => parseNarrative(minimal + "\n## hook\nAgain.\n")).toThrow(/Duplicate/);
    expect(() => parseNarrative(minimal.replace("holds.", "holds.\nAnd more."))).toThrow(/one sentence/);
  });
});

describe("the five shipped narratives", () => {
  it("all load", () => {
    expect(PROBLEMS).toHaveLength(5);
  });

  for (const problem of PROBLEMS) {
    const n = problem.narrative;
    const everyLine = [
      n.title,
      ...n.hook,
      ...n.beats.flatMap((b) => [b.caption, ...b.body]),
      n.claim,
      ...n.assumptions,
      ...n.breakIt,
      ...n.honesty,
      ...n.handoff,
      ...n.resources.flatMap((r) => [r.title, r.note]),
    ];

    describe(problem.id, () => {
      it("has 4 to 6 beats with a caption each", () => {
        expect(n.beats.length).toBeGreaterThanOrEqual(4);
        expect(n.beats.length).toBeLessThanOrEqual(6);
      });

      it("states the general case in its claim", () => {
        expect(n.claim).toMatch(/\b(every|however|any)\b/i);
      });

      it("never uses the em dash", () => {
        for (const line of everyLine) expect(line).not.toContain("—");
      });

      it("reserves the word proof for Lean", () => {
        // Outside the handoff, "proof" may only appear when denying that something is one.
        const outsideHandoff = everyLine.filter((line) => !n.handoff.includes(line));
        for (const line of outsideHandoff) expect(line).not.toMatch(/\bproo?f|\bprove/i);
        for (const line of n.handoff.filter((l) => /\bproo?f|\bprove/i.test(l))) {
          expect(line).toMatch(/Lean|not a proof/);
        }
      });

      it("agrees with its pack: beats, captions, claim, assumptions and term links", () => {
        const beats = problem.pack.level.explain.beats;
        expect(beats.map((b) => b.label)).toEqual(n.beats.map((b) => b.id));
        expect(beats.map((b) => b.caption)).toEqual(n.beats.map((b) => b.caption));
        expect(problem.pack.claimPlain).toBe(n.claim);
        expect(problem.pack.hypothesesPlain).toEqual(n.assumptions);
        expect(problem.pack.honestyLine).toBe(n.honesty.join(" "));
        expect(problem.pack.title).toBe(n.title);
        for (const link of problem.pack.termLinks) expect(n.claim).toContain(link.phrase);
      });

      it("has further reading", () => {
        expect(n.resources.length).toBeGreaterThanOrEqual(2);
      });

      it("says in the honesty line that Lean covers every case", () => {
        expect(n.honesty.join(" ")).toMatch(/Lean checks/);
      });
    });
  }
});
