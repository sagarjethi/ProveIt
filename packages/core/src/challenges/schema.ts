import { z } from "zod";

/**
 * Open challenges from across the web: math problems, science challenges, prize pools and
 * competitions people can contribute to. Data lives in `data/challenges/*.json`, one file per
 * collection batch, and every entry records how it was verified. Browser-safe.
 */

export const ChallengeKind = z.enum(["math", "science"]);

export const ChallengeStatus = z.enum([
  /** Unsolved, anyone may attack it. */
  "open",
  /** A competition or prize round that is accepting entries now. */
  "active-competition",
  /** A competition still running (teams competing, judging under way) but closed to new entries. */
  "entries-closed",
  /** Some cases or a weaker form solved; the full problem is open. */
  "partially-solved",
  /** Solved; kept for history and for formalization work (for example Lean proofs of known results). */
  "solved",
  /** A competition or prize that has ended or been withdrawn. */
  "closed",
]);

export const ContributionKind = z.enum([
  "prove",
  "formalize",
  "compute",
  "compete",
  "donate",
  "citizen-science",
  "discuss",
]);

const Url = z.url({ protocol: /^https$/ });

export const Prize = z.strictObject({
  /** Amount in `currency`, or null when the prize is not a fixed sum (for example "varies"). */
  amount: z.number().nonnegative().nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  /** Human text exactly as the sponsor states it, for example "US$1,000,000". */
  display: z.string().min(1),
  sponsor: z.string().min(1),
  url: Url,
  /** Conditions in brief, for example "refereed publication, then two years". */
  conditions: z.string().optional(),
});

export const Contribution = z.strictObject({
  kind: ContributionKind,
  label: z.string().min(1),
  url: Url,
});

export const Verification = z.strictObject({
  /** ISO date the facts (status, prize, links) were last checked against the source. */
  checkedAt: z.iso.date(),
  /** Who checked: "collector" on first collection, "verifier" after the independent second check. */
  by: z.enum(["collector", "verifier"]),
  /** The page that confirms the entry. */
  evidence: Url,
  note: z.string().optional(),
});

export const Challenge = z.strictObject({
  /** Stable slug, unique across all batches. */
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1),
  kind: ChallengeKind,
  /** Broad field, for example "Number theory" or "Biology". */
  field: z.string().min(1),
  /** Plain-words statement a general audience can read, one or two sentences. */
  summary: z.string().min(1),
  status: ChallengeStatus,
  /** Who poses or hosts it. */
  source: z.strictObject({ name: z.string().min(1), url: Url }),
  prize: Prize.optional(),
  contribute: z.array(Contribution),
  /** Whether a machine-checkable Lean statement exists, and where. */
  lean: z.strictObject({ formalized: z.boolean(), url: Url.optional() }).optional(),
  tags: z.array(z.string().min(1)),
  /** ISO date entries close, for competitions. */
  deadline: z.iso.date().optional(),
  verified: z.array(Verification).min(1),
});
export type Challenge = z.infer<typeof Challenge>;

export const ChallengeBatch = z
  .strictObject({
    batch: z.string().regex(/^[a-z0-9-]+$/),
    collectedAt: z.iso.date(),
    challenges: z.array(Challenge),
  })
  .superRefine((batch, ctx) => {
    const seen = new Set<string>();
    batch.challenges.forEach((c, i) => {
      if (seen.has(c.id)) ctx.addIssue({ code: "custom", path: ["challenges", i, "id"], message: `duplicate id ${c.id}` });
      seen.add(c.id);
      if (c.status === "active-competition" && !c.deadline && !c.contribute.some((k) => k.kind === "compete")) {
        ctx.addIssue({ code: "custom", path: ["challenges", i], message: "an active competition needs a deadline or a compete link" });
      }
    });
  });
export type ChallengeBatch = z.infer<typeof ChallengeBatch>;
