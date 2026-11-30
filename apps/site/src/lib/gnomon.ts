/**
 * The Galileo odd-number law as plain data: layer k of an n by n square is an
 * L-shaped "gnomon" of 2k - 1 cells, so the first n odd numbers fill the square.
 */

export interface Cell {
  readonly row: number;
  readonly col: number;
  /** 1-based layer: the cell belongs to the gnomon that completes the k by k square. */
  readonly layer: number;
}

export function oddNumbers(n: number): number[] {
  return Array.from({ length: n }, (_, i) => 2 * i + 1);
}

export function gnomonCells(n: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      cells.push({ row, col, layer: Math.max(row, col) + 1 });
    }
  }
  return cells;
}

export interface CaseResult {
  readonly n: number;
  readonly sum: number;
  readonly square: number;
  readonly holds: boolean;
}

/** Checks one value of n by actually adding, the way a person would. */
export function checkCase(n: number): CaseResult {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += 2 * i + 1;
  const square = n * n;
  return { n, sum, square, holds: sum === square };
}
