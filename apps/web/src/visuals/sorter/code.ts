/**
 * The standard genetic code (NCBI translation table 1) and the pure layout maths for the
 * codon sorter. No React or three.js here, so it is easy to test.
 */

const BASES = "UCAG";
/** NCBI table 1, codons in UCAG x UCAG x UCAG order; `*` is stop. */
const TABLE_1 = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";

export interface Codon {
  readonly index: number;
  readonly letters: string;
  /** One-letter amino-acid code, or `*` for stop. */
  readonly meaning: string;
}

export const CODONS: readonly Codon[] = Array.from({ length: 64 }, (_, index) => ({
  index,
  letters: `${BASES[Math.floor(index / 16)]}${BASES[Math.floor(index / 4) % 4]}${BASES[index % 4]}`,
  meaning: TABLE_1[index] as string,
}));

/** The 21 bins: 20 amino acids in alphabetical one-letter order, then stop. */
export const BINS: readonly string[] = [...new Set(TABLE_1.replace(/\*/g, ""))].sort().concat("*");

export const BIN_NAMES: Readonly<Record<string, string>> = {
  A: "Ala", C: "Cys", D: "Asp", E: "Glu", F: "Phe", G: "Gly", H: "His", I: "Ile", K: "Lys", L: "Leu",
  M: "Met", N: "Asn", P: "Pro", Q: "Gln", R: "Arg", S: "Ser", T: "Thr", V: "Val", W: "Trp", Y: "Tyr", "*": "Stop",
};

/** An assignment maps every codon index to a bin index. */
export type Assignment = readonly number[];

export const REAL_ASSIGNMENT: Assignment = CODONS.map((c) => BINS.indexOf(c.meaning));

/** Deterministic pseudo-random numbers (mulberry32), so the "alien code" is the same on every scrub. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomAssignment(seed: number, items = 64, boxes = 21): Assignment {
  const next = seeded(seed);
  return Array.from({ length: items }, () => Math.floor(next() * boxes));
}

/** The most even spread possible: deal items round-robin. Its fullest box holds ceil(items / boxes). */
export function evenAssignment(items: number, boxes: number): Assignment {
  return Array.from({ length: items }, (_, i) => i % boxes);
}

/** Stack height of each item inside its box, in assignment order. */
export function levels(assignment: Assignment): number[] {
  const counts = new Map<number, number>();
  return assignment.map((box) => {
    const level = counts.get(box) ?? 0;
    counts.set(box, level + 1);
    return level;
  });
}

export function counts(assignment: Assignment, boxes: number): number[] {
  const out = new Array<number>(boxes).fill(0);
  for (const box of assignment) out[box] = (out[box] ?? 0) + 1;
  return out;
}

export const guaranteedMax = (items: number, boxes: number) => Math.ceil(items / boxes);
