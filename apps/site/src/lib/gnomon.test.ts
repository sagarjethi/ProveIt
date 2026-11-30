import { describe, expect, it } from "vitest";
import { checkCase, gnomonCells, oddNumbers } from "./gnomon";

describe("oddNumbers", () => {
  it("lists the first n odd numbers", () => {
    expect(oddNumbers(5)).toEqual([1, 3, 5, 7, 9]);
    expect(oddNumbers(0)).toEqual([]);
  });
});

describe("gnomonCells", () => {
  it("fills an n by n square exactly once", () => {
    const cells = gnomonCells(6);
    expect(cells).toHaveLength(36);
    const keys = new Set(cells.map((c) => `${c.row},${c.col}`));
    expect(keys.size).toBe(36);
  });

  it("puts 2k - 1 cells in layer k", () => {
    const cells = gnomonCells(6);
    for (let k = 1; k <= 6; k++) {
      expect(cells.filter((c) => c.layer === k)).toHaveLength(2 * k - 1);
    }
  });
});

describe("checkCase", () => {
  it("adds the odd numbers and compares with n times n", () => {
    expect(checkCase(4)).toEqual({ n: 4, sum: 16, square: 16, holds: true });
    expect(checkCase(1000).sum).toBe(1_000_000);
  });

  it("treats n = 0 as the empty sum", () => {
    expect(checkCase(0)).toEqual({ n: 0, sum: 0, square: 0, holds: true });
  });
});
