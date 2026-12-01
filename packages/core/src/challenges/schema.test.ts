import { describe, expect, it } from "vitest";
import { ChallengeBatch } from "./schema.js";

const entry = {
  id: "riemann-hypothesis",
  title: "Riemann hypothesis",
  kind: "math",
  field: "Number theory",
  summary: "Every nontrivial zero of the Riemann zeta function has real part one half.",
  status: "open",
  source: { name: "Clay Mathematics Institute", url: "https://www.claymath.org/millennium/riemann-hypothesis/" },
  prize: { amount: 1000000, currency: "USD", display: "US$1,000,000", sponsor: "Clay Mathematics Institute", url: "https://www.claymath.org/millennium-problems/" },
  contribute: [{ kind: "prove", label: "Millennium Prize rules", url: "https://www.claymath.org/millennium-problems/" }],
  tags: ["millennium"],
  verified: [{ checkedAt: "2026-12-01", by: "collector", evidence: "https://www.claymath.org/millennium-problems/" }],
};

describe("ChallengeBatch", () => {
  it("accepts a valid batch", () => {
    expect(ChallengeBatch.safeParse({ batch: "t", collectedAt: "2026-12-01", challenges: [entry] }).success).toBe(true);
  });
  it("rejects duplicate ids and http links", () => {
    expect(ChallengeBatch.safeParse({ batch: "t", collectedAt: "2026-12-01", challenges: [entry, entry] }).success).toBe(false);
    const insecure = { ...entry, source: { name: "x", url: "http://example.com" } };
    expect(ChallengeBatch.safeParse({ batch: "t", collectedAt: "2026-12-01", challenges: [insecure] }).success).toBe(false);
  });
});
