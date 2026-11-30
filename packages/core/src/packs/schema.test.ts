import { describe, expect, it } from "vitest";
import { ProblemPack } from "./schema.js";

const base = {
  id: "codon-pigeonhole",
  title: "t",
  scienceHook: "s",
  difficulty: 2,
  category: { math: { area: "Combinatorics", topic: "Pigeonhole principle" }, science: { field: "Biology", topic: "Genetics" } },
  claimPlain: "Some meaning gets 4 codons.",
  hypothesesPlain: [],
  honestyLine: "h",
  termLinks: [],
  level: {
    engine: "sorter",
    explain: { beats: [{ label: "a", caption: "b", durationSec: 5 }] },
    play: { items: 64, boxes: 21, itemLabels: "codons", boxLabels: "aminoAcidsPlusStop", realAssignment: "ncbiTable1" },
    breakIt: { mode: "capEachBox", cap: 3, adversary: "greedySpread" },
  },
  lean: { theoremName: "x", statementFile: "Statement.lean", solutionFile: "Solution.lean", banned: [], bannedHardMode: [] },
};

describe("ProblemPack", () => {
  it("accepts a valid pack", () => {
    expect(ProblemPack.safeParse(base).success).toBe(true);
  });

  it("rejects a trivial pigeonhole level", () => {
    const pack = structuredClone(base);
    pack.level.play.items = 63;
    expect(ProblemPack.safeParse(pack).success).toBe(false);
  });

  it("rejects a claim that calls itself a proof", () => {
    expect(ProblemPack.safeParse({ ...base, claimPlain: "This is proved." }).success).toBe(false);
  });
});
