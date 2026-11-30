import { describe, expect, it } from "vitest";
import { distanceFallen, gap, gnomonCell, odd, squareCells, sumOfOdds } from "./model";

describe("galileo model", () => {
  it("gaps between ticks are the odd numbers", () => {
    expect([1, 2, 3, 4, 5].map(gap)).toEqual([1, 3, 5, 7, 9]);
    for (let k = 1; k <= 200; k++) expect(gap(k)).toBe(odd(k));
  });

  it("adding odd numbers one by one lands on squares for the cases tried here", () => {
    for (let n = 0; n <= 500; n++) expect(sumOfOdds(n)).toBe(n * n);
    expect(distanceFallen(4)).toBe(16);
  });

  it("gnomons 1 to n tile the n by n square exactly: no hole, no overlap", () => {
    for (let n = 1; n <= 30; n++) {
      const seen = new Set(squareCells(n).map((c) => `${c.i},${c.j}`));
      expect(seen.size).toBe(n * n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) expect(seen.has(`${i},${j}`)).toBe(true);
    }
  });

  it("each gnomon has one corner and two arms of equal length", () => {
    for (let k = 1; k <= 20; k++) {
      const cells = Array.from({ length: odd(k) }, (_, m) => gnomonCell(k, m));
      expect(cells.filter((c) => c.j === k - 1 && c.i < k - 1)).toHaveLength(k - 1);
      expect(cells.filter((c) => c.i === k - 1 && c.j < k - 1)).toHaveLength(k - 1);
      expect(cells.filter((c) => c.i === k - 1 && c.j === k - 1)).toHaveLength(1);
    }
    expect(() => gnomonCell(3, 5)).toThrow();
  });
});
