import { PACK_IDS, ProblemPack, type ProblemId } from "@mathsui/core";
import { parseNarrative, type Narrative } from "./narrative";

/**
 * The problem catalog the UI renders: each problem's validated `pack.json` plus its
 * parsed `narrative.md`, both read from `problems/<id>/` at build time. A pack that
 * fails validation throws at startup rather than rendering half a page.
 */

export type { ProblemId };

export interface Problem {
  readonly id: ProblemId;
  readonly pack: ProblemPack;
  readonly narrative: Narrative;
  /** Field of science the story comes from. */
  readonly field: string;
  /** The mathematics the fact rests on, in a word or two. */
  readonly math: string;
  /** True when an accepted Lean proof for this problem is in the repo. */
  readonly proved: boolean;
}

const SUBJECTS: Record<ProblemId, { field: string; math: string }> = {
  "galileo-odd-sum": { field: "Physics", math: "Induction" },
  "codon-pigeonhole": { field: "Biology", math: "Pigeonhole principle" },
  "molecule-handshake": { field: "Chemistry", math: "Graph theory" },
  "parallax-triangle": { field: "Astronomy", math: "Euclidean geometry" },
  "projectile-energy": { field: "Physics", math: "Calculus" },
};

const solutions = Object.keys(import.meta.glob("../../../../problems/*/Solution.lean"));

const packs = import.meta.glob<unknown>("../../../../problems/*/pack.json", {
  import: "default",
  eager: true,
});
const narratives = import.meta.glob<string>("../../../../problems/*/narrative.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

function find<T>(files: Record<string, T>, id: ProblemId, name: string): T {
  const entry = Object.entries(files).find(([path]) => path.endsWith(`/${id}/${name}`));
  if (!entry) throw new Error(`Missing problems/${id}/${name}.`);
  return entry[1];
}

function load(id: ProblemId): Problem {
  const pack = ProblemPack.parse(find(packs, id, "pack.json"));
  const narrative = parseNarrative(find(narratives, id, "narrative.md"));
  const proved = solutions.some((path) => path.endsWith(`/${id}/Solution.lean`));
  return { id, pack, narrative, ...SUBJECTS[id], proved };
}

/** Easiest first, so the gallery opens with the gentlest problem. */
export const PROBLEMS: readonly Problem[] = PACK_IDS.map(load).sort(
  (a, b) => a.pack.difficulty - b.pack.difficulty,
);

export function isProblemId(value: string): value is ProblemId {
  return (PACK_IDS as readonly string[]).includes(value);
}

export function getProblem(id: ProblemId): Problem {
  return PROBLEMS.find((p) => p.id === id) as Problem;
}
