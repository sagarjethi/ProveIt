import { z } from "zod";

/**
 * Problem pack schema: the contract between the Opus lane (lean fields) and the
 * Fable lane (claimPlain, hypothesesPlain, termLinks, level). Browser-safe.
 */

export const PACK_IDS = [
  "galileo-odd-sum",
  "codon-pigeonhole",
  "molecule-handshake",
  "parallax-triangle",
  "projectile-energy",
] as const;

export const PaletteName = z.enum([
  "orange",
  "skyBlue",
  "bluishGreen",
  "yellow",
  "blue",
  "vermilion",
  "reddishPurple",
]);

const Range = z.tuple([z.number(), z.number()]).refine(([a, b]) => a <= b, "range min must be <= max");

const Beat = z.strictObject({
  label: z.string().min(1),
  caption: z.string().min(1),
  durationSec: z.number().positive().max(60),
});

const Explain = z.strictObject({ beats: z.array(Beat).min(1).max(8) });

export const NumberBlocksLevel = z.strictObject({
  engine: z.literal("numberBlocks"),
  explain: Explain,
  play: z.strictObject({
    shape: z.literal("gnomonSquare"),
    nMin: z.number().int().min(1),
    nMax: z.number().int().max(200),
    nStart: z.number().int(),
    altView: z.literal("fallingBall"),
  }),
  breakIt: z.strictObject({
    mode: z.literal("pickN"),
    randomMax: z.number().int().positive(),
    showInvariant: z.literal("gnomonArmsMatch"),
  }),
});

export const SorterLevel = z.strictObject({
  engine: z.literal("sorter"),
  explain: Explain,
  play: z.strictObject({
    items: z.number().int().positive(),
    boxes: z.number().int().positive(),
    itemLabels: z.literal("codons"),
    boxLabels: z.literal("aminoAcidsPlusStop"),
    realAssignment: z.literal("ncbiTable1"),
  }),
  breakIt: z.strictObject({
    mode: z.literal("capEachBox"),
    cap: z.number().int().positive(),
    adversary: z.literal("greedySpread"),
  }),
});

export const GraphLevel = z.strictObject({
  engine: z.literal("graph"),
  explain: Explain,
  play: z.strictObject({
    palette: z.array(z.enum(["H", "C", "N", "O", "Cl", "X"])).min(1),
    allowBondOrders: z.array(z.union([z.literal(1), z.literal(2), z.literal(3)])).min(1),
    start: z.string().min(1),
  }),
  breakIt: z.strictObject({
    goal: z.literal("exactlyOneOdd"),
    randomMolecules: z.number().int().positive().max(100),
    showInvariant: z.literal("halfBondTally"),
  }),
});

export const SpaceTriangleLevel = z.strictObject({
  engine: z.literal("spaceMotion"),
  mode: z.literal("triangle"),
  explain: Explain,
  play: z.strictObject({
    vertices: z.tuple([z.literal("earth"), z.literal("sun"), z.literal("star")]),
    draggable: z.array(z.enum(["earth", "sun", "star"])).min(1),
    decimals: z.number().int().min(0).max(4),
  }),
  breakIt: z.strictObject({
    goal: z.literal("angleSumNot180"),
    extremes: z.array(z.enum(["farStar", "nearlyFlat"])),
  }),
});

export const SpaceProjectileLevel = z.strictObject({
  engine: z.literal("spaceMotion"),
  mode: z.literal("projectile"),
  explain: Explain,
  play: z.strictObject({
    speed: Range,
    angleDeg: Range,
    mass: Range,
    gravity: Range,
  }),
  breakIt: z.strictObject({
    goal: z.literal("totalEnergyChanges"),
    assumptionToggle: z.literal("airDrag"),
  }),
});

export const Level = z.union([
  NumberBlocksLevel,
  SorterLevel,
  GraphLevel,
  SpaceTriangleLevel,
  SpaceProjectileLevel,
]);
export type Level = z.infer<typeof Level>;
export type EngineId = Level["engine"];

/** What kind of problem this is, on both sides: the mathematics and the science it rests on. */
export const Category = z.strictObject({
  math: z.strictObject({
    /** Broad area, for example "Combinatorics". */
    area: z.string().min(1),
    /** The specific idea, for example "Pigeonhole principle". */
    topic: z.string().min(1),
  }),
  science: z.strictObject({
    /** Broad field, for example "Biology". */
    field: z.enum(["Physics", "Biology", "Chemistry", "Astronomy", "Earth science", "Medicine", "Ecology"]),
    topic: z.string().min(1),
  }),
});
export type Category = z.infer<typeof Category>;

/** Links a phrase of the plain claim to a Lean term and a visual element (Statement Studio). */
export const TermLink = z.strictObject({
  phrase: z.string().min(1),
  leanTerm: z.string().min(1),
  visualId: z.string().min(1),
  palette: PaletteName,
});

export const ProblemPack = z
  .strictObject({
    id: z.enum(PACK_IDS),
    title: z.string().min(1),
    scienceHook: z.string().min(1),
    difficulty: z.number().int().min(1).max(5),
    category: Category,
    // Fable lane fields
    claimPlain: z.string().min(1),
    hypothesesPlain: z.array(z.string().min(1)),
    honestyLine: z.string().min(1),
    termLinks: z.array(TermLink),
    level: Level,
    // Opus lane fields
    lean: z.strictObject({
      theoremName: z.string().min(1),
      statementFile: z.literal("Statement.lean"),
      solutionFile: z.literal("Solution.lean"),
      banned: z.array(z.string().min(1)),
      bannedHardMode: z.array(z.string().min(1)),
    }),
  })
  .superRefine((pack, ctx) => {
    const level = pack.level;
    if (level.engine === "sorter" && level.play.items <= level.breakIt.cap * level.play.boxes) {
      ctx.addIssue({ code: "custom", path: ["level"], message: "sorter claim is trivial: items must exceed cap * boxes" });
    }
    if (level.engine === "numberBlocks") {
      const { nMin, nMax, nStart } = level.play;
      if (nMin > nMax || nStart < nMin || nStart > nMax) {
        ctx.addIssue({ code: "custom", path: ["level", "play"], message: "nStart must lie in [nMin, nMax]" });
      }
    }
    if (/\bprov(e|ed|es|ing)\b|\bproof\b/i.test(pack.claimPlain)) {
      ctx.addIssue({ code: "custom", path: ["claimPlain"], message: "the claim must not say proof/proved; only the Lean panel proves" });
    }
  });
export type ProblemPack = z.infer<typeof ProblemPack>;
export type ProblemId = (typeof PACK_IDS)[number];
