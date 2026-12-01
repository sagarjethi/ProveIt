import { ChallengeBatch, type Challenge } from "@mathsui/core";

/**
 * Every challenge batch in data/challenges/, validated at build time against the shared schema.
 * A batch that fails validation throws, so a bad file can never ship half a page.
 */
const batches = import.meta.glob<unknown>("../../../../data/challenges/*.json", { import: "default", eager: true });

export const CHALLENGES: readonly Challenge[] = Object.entries(batches)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([path, raw]) => {
    const parsed = ChallengeBatch.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`${path}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    }
    return parsed.data.challenges;
  });

export const FIELDS = {
  math: [...new Set(CHALLENGES.filter((c) => c.kind === "math").map((c) => c.field))].sort(),
  science: [...new Set(CHALLENGES.filter((c) => c.kind === "science").map((c) => c.field))].sort(),
} as const;
