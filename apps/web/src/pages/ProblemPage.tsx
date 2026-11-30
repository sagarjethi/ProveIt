import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import type { Problem } from "../problems/catalog";
import { hasVisual } from "../problems/visuals";
import { hrefFor, MODES, type Mode } from "../shell/router";
import { MODE_NAMES } from "../shell/AppShell";
import { Claim } from "./Claim";
import { recordVisit } from "./Gallery";
import type { VisualModule } from "../visuals/kit/types";
import styles from "./ProblemPage.module.css";

export interface SectionProps {
  readonly problem: Problem;
  readonly mode: Mode;
  readonly visual: VisualModule;
  /** Element in the inspector where a section puts its controls and reading text. */
  readonly inspector: HTMLElement | null;
}

/** The 3D sections live in their own chunk so three.js loads only on a problem page. */
const LazySections = lazy(() => import("./Sections"));

/** The Solve dashboard is built in `src/solve/`; until it exists the shell shows the handoff. */
const solveModules = import.meta.glob<{ default: ComponentType<{ problem: Problem }> }>("../solve/index.tsx");
const loadSolve = Object.values(solveModules)[0];
const LazySolve = loadSolve ? lazy(loadSolve) : undefined;

export function ProblemPage({ problem, mode }: { readonly problem: Problem; readonly mode: Mode }) {
  const [inspector, setInspector] = useState<HTMLElement | null>(null);
  const { narrative, pack } = problem;
  // Progress on the home view is per viewer: note each step as it is opened.
  useEffect(() => recordVisit(problem.id, mode), [problem.id, mode]);
  const next = MODES[MODES.indexOf(mode) + 1];

  if (mode === "solve" && LazySolve) {
    return (
      <Suspense fallback={<p className={styles.pending}>Loading the solve view.</p>}>
        <LazySolve problem={problem} />
      </Suspense>
    );
  }

  return (
    <div className={styles.workspace}>
      <div className={styles.stageArea}>
        {mode === "solve" ? (
          <section className={styles.solve}>
            <h2>The claim, as Lean will check it</h2>
            <p>{narrative.handoff.join(" ")}</p>
            <dl className={styles.facts}>
              <div>
                <dt>Lean theorem</dt>
                <dd>
                  <code>{pack.lean.theoremName}</code>
                </dd>
              </div>
              <div>
                <dt>Shortcuts the agents may not use</dt>
                <dd>{pack.lean.banned.length > 0 ? pack.lean.banned.map((b) => <code key={b}>{b}</code>) : "None needed"}</dd>
              </div>
            </dl>
            <p className={styles.pending}>The live agent view connects here once the solving engine is running.</p>
          </section>
        ) : hasVisual(problem.id) ? (
          <Suspense fallback={<p className={styles.pending}>Loading the scene.</p>}>
            <LazySections problem={problem} mode={mode} inspector={inspector} />
          </Suspense>
        ) : (
          <p className={styles.pending}>The visual for this problem is not built yet.</p>
        )}
      </div>

      <aside className={styles.inspector} aria-label="Claim and controls">
        <div ref={setInspector} className={styles.slot} />
        <section className={styles.card}>
          <h2>What is claimed</h2>
          <Claim problem={problem} />
        </section>
        <section className={styles.card}>
          <h2>It assumes</h2>
          <ul>
            {narrative.assumptions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        {next ? (
          <a className={styles.next} href={hrefFor({ page: "problem", id: problem.id, mode: next })}>
            Next: {MODE_NAMES[next]}
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        ) : null}
      </aside>
    </div>
  );
}
