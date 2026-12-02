import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import type { Challenge } from "@mathsui/core";
import { CHALLENGES, FIELDS } from "./data";
import {
  DEFAULT_FILTERS,
  applyFilters,
  facetCounts,
  filtersFromQuery,
  filtersToQuery,
  prizeUsd,
  type ContributeFilter,
  type Filters,
  type KindFilter,
  type SortKey,
} from "./filter";
import { ChallengeArt } from "./art";
import styles from "./Challenges.module.css";

const STATUS_LABEL: Record<Challenge["status"], string> = {
  open: "Open",
  "active-competition": "Open for entries",
  "entries-closed": "Under way, entries closed",
  "partially-solved": "Partly solved",
  solved: "Solved",
  closed: "Closed",
};
const STATUS_MARK: Record<Challenge["status"], string> = {
  open: "○",
  "active-competition": "●",
  "entries-closed": "◑",
  "partially-solved": "◐",
  solved: "✓",
  closed: "■",
};
const STATUSES = Object.keys(STATUS_LABEL) as Challenge["status"][];

const CONTRIBUTE_LABEL: Record<ContributeFilter, string> = {
  prove: "Prove it",
  formalize: "Formalize in Lean",
  compute: "Donate computing",
  compete: "Enter the competition",
  donate: "Donate money",
  "citizen-science": "Citizen science",
  discuss: "Join the discussion",
};
const CONTRIBUTIONS = Object.keys(CONTRIBUTE_LABEL) as ContributeFilter[];

const usd = (n: number) =>
  n >= 1_000_000 ? `US$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `US$${Math.round(n / 1000)}k` : `US$${Math.round(n)}`;

/** Filters start open on wide screens and folded on phones, where they would push results far down. */
function filtersOpenByDefault(): boolean {
  return typeof window === "undefined" || window.matchMedia("(min-width: 961px)").matches;
}

function readQuery(): string {
  return window.location.hash.split("?")[1] ?? "";
}

/** Filter state mirrored into the hash, so a filtered view is a link anyone can open. */
function useFilters(): [Filters, (next: Partial<Filters>) => void, () => void] {
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(readQuery()));
  useEffect(() => {
    const query = filtersToQuery(filters);
    const hash = `#/challenges${query ? `?${query}` : ""}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, [filters]);
  return [filters, (next) => setFilters((f) => ({ ...f, ...next })), () => setFilters(DEFAULT_FILTERS)];
}

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({ on, count, onClick, children }: { on: boolean; count?: number | undefined; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.chip} aria-pressed={on} onClick={onClick} disabled={!on && count === 0}>
      {children}
      {count !== undefined ? <span className={styles.chipCount}>{count}</span> : null}
    </button>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend>{title}</legend>
      <div className={styles.chips}>{children}</div>
    </fieldset>
  );
}

function ChallengeCard({ c }: { c: Challenge }) {
  const twice = c.verified.some((v) => v.by === "verifier");
  const last = c.verified[c.verified.length - 1];
  return (
    <article className={styles.card} data-kind={c.kind}>
      <ChallengeArt challenge={c} className={styles.art} />
      <div className={styles.cardTop}>
        <span className={styles.kind} data-kind={c.kind}>
          {c.kind === "math" ? "Math" : "Science"}
        </span>
        <span className={styles.field}>{c.field}</span>
        <span className={styles.status} data-status={c.status}>
          <span aria-hidden="true">{STATUS_MARK[c.status]}</span> {STATUS_LABEL[c.status]}
        </span>
      </div>
      <h3>{c.title}</h3>
      {c.prize ? (
        <p className={styles.prize}>
          <strong>{c.prize.display}</strong> <span>from {c.prize.sponsor}</span>
          {c.prize.conditions ? <span className={styles.conditions}>{c.prize.conditions}</span> : null}
        </p>
      ) : null}
      <p className={styles.summary}>{c.summary}</p>
      {c.deadline ? <p className={styles.deadline}>Entries close {c.deadline}</p> : null}
      <div className={styles.actions}>
        {c.contribute.map((k) => (
          <a key={`${k.kind}-${k.url}`} className={styles.action} data-kind={k.kind} href={k.url} target="_blank" rel="noopener noreferrer">
            {k.label}
            <span aria-hidden="true"> ↗</span>
          </a>
        ))}
        {c.lean?.formalized && c.lean.url && !c.contribute.some((k) => k.url === c.lean?.url) ? (
          <a className={styles.action} data-kind="formalize" href={c.lean.url} target="_blank" rel="noopener noreferrer">
            Lean statement<span aria-hidden="true"> ↗</span>
          </a>
        ) : null}
      </div>
      <div className={styles.cardFoot}>
        <a href={c.source.url} target="_blank" rel="noopener noreferrer">
          Source: {c.source.name}
        </a>
        <span title={last ? `Last checked ${last.checkedAt}` : undefined}>
          {twice ? "✓✓ Verified twice" : "✓ Checked at source"}
          {last ? `, ${last.checkedAt}` : ""}
        </span>
      </div>
    </article>
  );
}

export default function ChallengesPage() {
  const [filters, set, reset] = useFilters();
  const searchId = useId();
  const results = useMemo(() => applyFilters(CHALLENGES, filters), [filters]);

  // Facets are counted on the set narrowed by every other filter, so counts stay honest.
  const without = (key: keyof Filters) => applyFilters(CHALLENGES, { ...filters, [key]: DEFAULT_FILTERS[key] });
  const fieldCounts = facetCounts(without("fields"), (c) => c.field);
  const statusCounts = facetCounts(without("statuses"), (c) => c.status);
  const contributeCounts = facetCounts(without("contribute"), (c) => c.contribute.map((k) => k.kind));
  const kindCounts = facetCounts(without("kind"), (c) => c.kind);

  const fields = filters.kind === "math" ? FIELDS.math : filters.kind === "science" ? FIELDS.science : [...FIELDS.math, ...FIELDS.science];
  const withPrize = CHALLENGES.filter((c) => c.prize);
  const openPool = CHALLENGES.filter((c) => c.prize && (c.status === "open" || c.status === "active-competition")).reduce(
    (sum, c) => sum + prizeUsd(c),
    0,
  );
  const active = filters !== DEFAULT_FILTERS && filtersToQuery(filters) !== "";

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>Open challenges</p>
          <h1>Unsolved problems you can work on today</h1>
          <p className={styles.lede}>
            Math and science challenges gathered from the sites that pose them, with their prizes and the ways anyone can
            help: prove, formalize, compute, compete or donate. Every entry links to its source.
          </p>
        </div>
        <dl className={styles.stats}>
          <div>
            <dt>Challenges</dt>
            <dd>{CHALLENGES.length}</dd>
          </div>
          <div>
            <dt>Open or running</dt>
            <dd>{CHALLENGES.filter((c) => c.status === "open" || c.status === "active-competition").length}</dd>
          </div>
          <div>
            <dt>Prize money still open</dt>
            <dd>{openPool > 0 ? `≈ ${usd(openPool)}` : "None"}</dd>
          </div>
          <div>
            <dt>With a Lean statement</dt>
            <dd>{CHALLENGES.filter((c) => c.lean?.formalized).length}</dd>
          </div>
        </dl>
      </header>

      <div className={styles.toolbar}>
        <label className={styles.search} htmlFor={searchId}>
          <span className={styles.visuallyHidden}>Search challenges</span>
          <input
            id={searchId}
            type="search"
            placeholder="Search: prime, protein, Erdős, dark matter…"
            value={filters.q}
            onChange={(e) => set({ q: e.target.value })}
          />
        </label>
        <div className={styles.segment} role="group" aria-label="Math or science">
          {(["all", "math", "science"] as KindFilter[]).map((k) => (
            <button key={k} type="button" aria-pressed={filters.kind === k} onClick={() => set({ kind: k, fields: [] })}>
              {k === "all" ? "All" : k === "math" ? "Math" : "Science"}
              {k !== "all" ? <span className={styles.chipCount}>{kindCounts.get(k) ?? 0}</span> : null}
            </button>
          ))}
        </div>
        <label className={styles.sort}>
          Sort
          <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortKey })}>
            <option value="prize">Biggest prize</option>
            <option value="deadline">Closing soonest</option>
            <option value="title">A to Z</option>
          </select>
        </label>
      </div>

      <div className={styles.body}>
        <aside className={styles.filters} aria-label="Filters">
          <details open={filtersOpenByDefault()}>
            <summary>Filters</summary>
            <FilterGroup title="Field">
              {fields.map((f) => (
                <Chip key={f} on={filters.fields.includes(f)} count={fieldCounts.get(f) ?? 0} onClick={() => set({ fields: toggle(filters.fields, f) })}>
                  {f}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup title="Status">
              {STATUSES.map((s) => (
                <Chip key={s} on={filters.statuses.includes(s)} count={statusCounts.get(s) ?? 0} onClick={() => set({ statuses: toggle(filters.statuses, s) })}>
                  {STATUS_LABEL[s]}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup title="How you can help">
              {CONTRIBUTIONS.map((k) => (
                <Chip key={k} on={filters.contribute.includes(k)} count={contributeCounts.get(k) ?? 0} onClick={() => set({ contribute: toggle(filters.contribute, k) })}>
                  {CONTRIBUTE_LABEL[k]}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup title="Must have">
              <Chip on={filters.prizeOnly} onClick={() => set({ prizeOnly: !filters.prizeOnly })}>
                A prize ({withPrize.length})
              </Chip>
              <Chip on={filters.leanOnly} onClick={() => set({ leanOnly: !filters.leanOnly })}>
                A Lean statement
              </Chip>
            </FilterGroup>
            {active ? (
              <button type="button" className={styles.reset} onClick={reset}>
                Clear all filters
              </button>
            ) : null}
          </details>
        </aside>

        <section className={styles.results} aria-label="Results">
          <p className={styles.count} aria-live="polite">
            Showing {results.length} of {CHALLENGES.length}
          </p>
          {results.length === 0 ? (
            <div className={styles.empty}>
              <p>{CHALLENGES.length === 0 ? "The catalog is being collected and verified. Check back shortly." : "No challenge matches all of these filters."}</p>
              {active ? (
                <button type="button" className={styles.reset} onClick={reset}>
                  Clear all filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className={styles.list}>
              {results.map((c) => (
                <ChallengeCard key={c.id} c={c} />
              ))}
            </div>
          )}
          <p className={styles.disclaimer}>
            Prizes are paid by the organisations that offer them, under their own rules. ProveIt does not hold or collect
            money; donate and enter links go to the host’s own page.
          </p>
        </section>
      </div>
    </div>
  );
}
