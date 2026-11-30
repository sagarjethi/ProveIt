import { describe, expect, it } from "vitest";
import { closenessScore, starsFor } from "./game";

describe("game scoring", () => {
  it("gives full marks for an exact guess and none at the tolerance", () => {
    expect(closenessScore(9, 9, 4)).toBe(100);
    expect(closenessScore(11, 9, 4)).toBe(50);
    expect(closenessScore(13, 9, 4)).toBe(0);
    expect(closenessScore(40, 9, 4)).toBe(0);
  });

  it("is symmetric around the target", () => {
    expect(closenessScore(7, 9, 4)).toBe(closenessScore(11, 9, 4));
  });

  it("maps points to stars", () => {
    expect([0, 24, 25, 59, 60, 89, 90, 100].map(starsFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});
