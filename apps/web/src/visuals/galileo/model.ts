/**
 * Pure model for the Galileo visual. Distances are in "gap units": the distance the
 * ball covers during the first tick. Time is in ticks.
 */

/** Distance fallen from rest after `ticks` ticks, under constant acceleration. */
export function distanceFallen(ticks: number): number {
  return ticks * ticks;
}

/** Distance covered during tick `k` (1-based): the k-th odd number. */
export function gap(k: number): number {
  return distanceFallen(k) - distanceFallen(k - 1);
}

/** The k-th odd number, 1-based: 1, 3, 5, ... */
export function odd(k: number): number {
  return 2 * k - 1;
}

/** Add the first n odd numbers one by one. Deliberately not a closed form: this is the left side of the claim. */
export function sumOfOdds(n: number): number {
  let total = 0;
  for (let k = 1; k <= n; k++) total += odd(k);
  return total;
}

export interface Cell {
  /** Column, 0-based from the left. */
  readonly i: number;
  /** Row, 0-based from the bottom. */
  readonly j: number;
}

/**
 * Where block `m` (0-based, 0 to 2k - 2) of gnomon `k` sits in the square.
 * Gnomon k is an L: k blocks along the top row of the k-by-k square, then k - 1 down its right column.
 */
export function gnomonCell(k: number, m: number): Cell {
  if (m < 0 || m >= odd(k)) throw new Error(`Gnomon ${k} has no block ${m}.`);
  return m < k ? { i: m, j: k - 1 } : { i: k - 1, j: 2 * k - 2 - m };
}

/** All cells of gnomons 1 to n, tagged with their gnomon. */
export function squareCells(n: number): (Cell & { readonly k: number; readonly m: number })[] {
  const cells = [];
  for (let k = 1; k <= n; k++) {
    for (let m = 0; m < odd(k); m++) cells.push({ ...gnomonCell(k, m), k, m });
  }
  return cells;
}

/**
 * When a ball rolling from rest reaches each distance along the ramp, in ticks.
 * Distance grows as the square of time, so time is the square root of distance.
 */
export function ringTimes(positions: readonly number[]): number[] {
  return positions.map((units) => Math.sqrt(units));
}

/** The waits between rings, starting from the release at time 0. */
export function ringGaps(positions: readonly number[]): number[] {
  const times = ringTimes(positions);
  return times.map((time, index) => time - (times[index - 1] ?? 0));
}

/**
 * How even the rhythm of the rings is, 0 to 100. It is 100 exactly when every wait is
 * the same, which happens when the bells sit at 1, 4, 9, 16, ... times some unit.
 */
export function rhythmScore(positions: readonly number[]): number {
  const gaps = ringGaps(positions);
  if (gaps.length < 2) return 0;
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  if (!(mean > 0)) return 0;
  const variance = gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / gaps.length;
  const spread = Math.sqrt(variance) / mean;
  return Math.round(100 * Math.max(0, 1 - spread / 0.3));
}
