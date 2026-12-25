import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import type { Challenge } from "@mathsui/core";
import { CHALLENGES } from "../data";
import { ChallengeArt, hasBespokeArt } from "./index";
import { MOTIFS } from "./motifs";

const draw = (c: Challenge) => renderToStaticMarkup(createElement(ChallengeArt, { challenge: c }));

describe("ChallengeArt", () => {
  it("draws every challenge in the catalog without throwing and without NaN", () => {
    for (const c of CHALLENGES) {
      const svg = draw(c);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).not.toContain("NaN");
    }
    // Hundreds of drawings in one test: the default 5 seconds is too short on a busy machine.
  }, 60_000);

  it("has a motif for every field in the catalog", () => {
    const missing = [...new Set(CHALLENGES.map((c) => c.field.toLowerCase()))].filter((f) => !(f in MOTIFS));
    expect(missing).toEqual([]);
  });

  it("is deterministic per id and different between ids", () => {
    const [a, b] = CHALLENGES.filter((c) => c.field === "Graph theory");
    if (!a || !b) throw new Error("need two graph theory challenges");
    expect(draw(a)).toBe(draw(a));
    expect(draw(a)).not.toBe(draw(b));
  });

  it("uses hand-made art for the famous problems that are in the catalog", () => {
    for (const id of ["millennium-riemann-hypothesis", "collatz-conjecture-bakuage-prize", "twin-prime-conjecture", "dark-matter"]) {
      expect(CHALLENGES.some((c) => c.id === id)).toBe(true);
      expect(hasBespokeArt(id)).toBe(true);
    }
  });
});
