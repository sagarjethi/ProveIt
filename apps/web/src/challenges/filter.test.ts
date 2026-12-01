import { describe, expect, it } from "vitest";
import type { Challenge } from "@mathsui/core";
import { DEFAULT_FILTERS, applyFilters, filtersFromQuery, filtersToQuery } from "./filter";

const base = (over: Partial<Challenge>): Challenge => ({
  id: "x",
  title: "X",
  kind: "math",
  field: "Number theory",
  summary: "s",
  status: "open",
  source: { name: "src", url: "https://example.org" },
  contribute: [],
  tags: [],
  verified: [{ checkedAt: "2026-12-01", by: "collector", evidence: "https://example.org" }],
  ...over,
});

const all: Challenge[] = [
  base({ id: "rh", title: "Riemann hypothesis", prize: { amount: 1_000_000, currency: "USD", display: "US$1,000,000", sponsor: "Clay", url: "https://example.org" } }),
  base({ id: "twin", title: "Twin prime conjecture", lean: { formalized: true, url: "https://example.org/l" } }),
  base({ id: "dm", title: "Dark matter", kind: "science", field: "Physics", contribute: [{ kind: "citizen-science", label: "Join", url: "https://example.org" }] }),
  base({ id: "xp", title: "XPRIZE", kind: "science", field: "Medicine", status: "active-competition", deadline: "2027-01-01", prize: { amount: 500_000, currency: "EUR", display: "€500,000", sponsor: "XPRIZE", url: "https://example.org" } }),
];

describe("applyFilters", () => {
  it("sorts by biggest prize by default, converting currency", () => {
    expect(applyFilters(all, DEFAULT_FILTERS).map((c) => c.id).slice(0, 2)).toEqual(["rh", "xp"]);
  });
  it("filters by kind, field, prize, Lean and contribution", () => {
    expect(applyFilters(all, { ...DEFAULT_FILTERS, kind: "science" }).map((c) => c.id).sort()).toEqual(["dm", "xp"]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, prizeOnly: true }).length).toBe(2);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, leanOnly: true }).map((c) => c.id)).toEqual(["twin"]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, contribute: ["citizen-science"] }).map((c) => c.id)).toEqual(["dm"]);
    expect(applyFilters(all, { ...DEFAULT_FILTERS, fields: ["Medicine"] }).map((c) => c.id)).toEqual(["xp"]);
  });
  it("searches every word across title, summary and tags", () => {
    expect(applyFilters(all, { ...DEFAULT_FILTERS, q: "twin prime" }).map((c) => c.id)).toEqual(["twin"]);
  });
  it("ranks prizes that can still be won above ended ones", () => {
    const ended = base({ id: "aimo", title: "AIMO", status: "closed", prize: { amount: 10_000_000, currency: "USD", display: "$10mn", sponsor: "XTX", url: "https://example.org" } });
    expect(applyFilters([...all, ended], DEFAULT_FILTERS)[0]?.id).toBe("rh");
  });
  it("sorts by closing date with open-ended ones last", () => {
    expect(applyFilters(all, { ...DEFAULT_FILTERS, sort: "deadline" })[0]?.id).toBe("xp");
  });
});

describe("query round trip", () => {
  it("restores the same filters from a shared link", () => {
    const f = { ...DEFAULT_FILTERS, q: "prime", kind: "math" as const, fields: ["Number theory"], prizeOnly: true, sort: "title" as const };
    expect(filtersFromQuery(filtersToQuery(f))).toEqual(f);
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe("");
  });
});
