import { describe, expect, it } from "vitest";
import { BINS, CODONS, REAL_ASSIGNMENT, counts, evenAssignment, guaranteedMax, randomAssignment } from "./code";

describe("genetic code", () => {
  it("has 64 codons and 21 meanings", () => {
    expect(CODONS).toHaveLength(64);
    expect(BINS).toHaveLength(21);
    expect(CODONS.find((c) => c.letters === "AUG")?.meaning).toBe("M");
    expect(CODONS.find((c) => c.letters === "UGG")?.meaning).toBe("W");
    expect(CODONS.filter((c) => c.meaning === "*").map((c) => c.letters).sort()).toEqual(["UAA", "UAG", "UGA"]);
  });

  it("gives leucine, serine and arginine six codons each", () => {
    const c = counts(REAL_ASSIGNMENT, 21);
    for (const aa of ["L", "S", "R"]) expect(c[BINS.indexOf(aa)]).toBe(6);
  });
});

describe("pigeonhole", () => {
  it("every assignment we try has a bin with at least ceil(64/21) = 4", () => {
    expect(guaranteedMax(64, 21)).toBe(4);
    for (let seed = 1; seed <= 200; seed++) {
      expect(Math.max(...counts(randomAssignment(seed), 21))).toBeGreaterThanOrEqual(4);
    }
    expect(Math.max(...counts(evenAssignment(64, 21), 21))).toBe(4);
  });
});
