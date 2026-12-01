import type { Challenge } from "@mathsui/core";

/** Everything the Challenges page can filter and sort by. Pure, so it is easy to test. */

export type KindFilter = "all" | "math" | "science";
export type SortKey = "prize" | "title" | "deadline";
export type ContributeFilter = "prove" | "formalize" | "compute" | "compete" | "donate" | "citizen-science" | "discuss";

export interface Filters {
  readonly q: string;
  readonly kind: KindFilter;
  readonly fields: readonly string[];
  readonly statuses: readonly Challenge["status"][];
  readonly prizeOnly: boolean;
  readonly leanOnly: boolean;
  readonly contribute: readonly ContributeFilter[];
  readonly sort: SortKey;
}

export const DEFAULT_FILTERS: Filters = {
  q: "",
  kind: "all",
  fields: [],
  statuses: [],
  prizeOnly: false,
  leanOnly: false,
  contribute: [],
  sort: "prize",
};

/** Rough USD value for sorting and totals only; the page always shows the sponsor's own wording. */
const TO_USD: Record<string, number> = { USD: 1, EUR: 1.08, GBP: 1.27, CHF: 1.13, CAD: 0.73, AUD: 0.66, JPY: 0.0067, INR: 0.012, CNY: 0.14 };

export function prizeUsd(c: Challenge): number {
  const p = c.prize;
  if (!p || p.amount === null) return 0;
  return p.amount * (TO_USD[p.currency] ?? 0);
}

function matchesText(c: Challenge, q: string): boolean {
  if (!q) return true;
  const hay = `${c.title} ${c.summary} ${c.field} ${c.source.name} ${c.tags.join(" ")} ${c.prize?.sponsor ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

export function applyFilters(all: readonly Challenge[], f: Filters): Challenge[] {
  const out = all.filter(
    (c) =>
      (f.kind === "all" || c.kind === f.kind) &&
      (f.fields.length === 0 || f.fields.includes(c.field)) &&
      (f.statuses.length === 0 || f.statuses.includes(c.status)) &&
      (!f.prizeOnly || c.prize !== undefined) &&
      (!f.leanOnly || c.lean?.formalized === true) &&
      (f.contribute.length === 0 || c.contribute.some((k) => f.contribute.includes(k.kind))) &&
      matchesText(c, f.q),
  );
  const byTitle = (a: Challenge, b: Challenge) => a.title.localeCompare(b.title);
  if (f.sort === "title") return out.sort(byTitle);
  if (f.sort === "deadline") {
    // Soonest deadline first; open-ended challenges after, by title.
    return out.sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || byTitle(a, b));
  }
  // Prizes someone can still win come first; ended or solved ones follow, each group by size.
  const winnable = (c: Challenge) => (c.status === "open" || c.status === "active-competition" || c.status === "partially-solved" ? 0 : 1);
  return out.sort((a, b) => winnable(a) - winnable(b) || prizeUsd(b) - prizeUsd(a) || byTitle(a, b));
}

/** Facet counts for the filter chips, computed on the set narrowed by every OTHER filter. */
export function facetCounts<K extends string>(items: readonly Challenge[], key: (c: Challenge) => K | readonly K[]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const c of items) {
    const v = key(c);
    const values = (Array.isArray(v) ? v : [v]) as readonly K[];
    for (const value of new Set(values)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/* Filters live in the hash query so a filtered view can be shared as a link. */

const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

export function filtersFromQuery(query: string): Filters {
  const p = new URLSearchParams(query);
  const kind = p.get("kind");
  const sort = p.get("sort");
  return {
    q: p.get("q") ?? "",
    kind: kind === "math" || kind === "science" ? kind : "all",
    fields: list(p.get("field")),
    statuses: list(p.get("status")) as Challenge["status"][],
    prizeOnly: p.get("prize") === "1",
    leanOnly: p.get("lean") === "1",
    contribute: list(p.get("contribute")) as ContributeFilter[],
    sort: sort === "title" || sort === "deadline" ? sort : "prize",
  };
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.kind !== "all") p.set("kind", f.kind);
  if (f.fields.length) p.set("field", f.fields.join(","));
  if (f.statuses.length) p.set("status", f.statuses.join(","));
  if (f.prizeOnly) p.set("prize", "1");
  if (f.leanOnly) p.set("lean", "1");
  if (f.contribute.length) p.set("contribute", f.contribute.join(","));
  if (f.sort !== "prize") p.set("sort", f.sort);
  return p.toString();
}
