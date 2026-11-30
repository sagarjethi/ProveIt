import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import type { Problem } from "../problems/catalog";
import { hasVisual } from "../problems/visuals";
import type { Mode } from "../shell/router";
import { Category } from "./Category";
import { Claim } from "./Claim";
import { recordVisit } from "../problems/progress";
import type { VisualModule } from "../visuals/kit/types";
import { useNarrator } from "../visuals/kit/narration";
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
  const narrator = useNarrator();
  // Progress on the home view is per viewer: note each step as it is opened.
  useEffect(() => recordVisit(problem.id, mode), [problem.id, mode]);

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
          <Suspense
            fallback={
              <div className={styles.skeleton} role="status">
                <span className="visually-hidden">Loading the scene.</span>
              </div>
            }
          >
            <LazySections problem={problem} mode={mode} inspector={inspector} />
          </Suspense>
        ) : (
          <p className={styles.pending}>The visual for this problem is not built yet.</p>
        )}
      </div>

      <aside className={styles.inspector} aria-label="Claim and controls">
        <div ref={setInspector} className={styles.slot} />
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2>What is claimed</h2>
            {narrator.supported ? (
              <button
                type="button"
                className={styles.listen}
                aria-pressed={narrator.speaking}
                onClick={() =>
                  narrator.speaking
                    ? narrator.stop()
                    : narrator.speak(
                        [narrative.title + ".", ...narrative.hook, "The claim.", narrative.claim, "It assumes:", ...narrative.assumptions].join(" "),
                      )
                }
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  {narrator.speaking ? <path d="M4.5 4.5h7v7h-7z" /> : <path d="M3 6.2v3.6h2.4L8.6 12.5v-9L5.4 6.2zM10.8 5.6a3.4 3.4 0 0 1 0 4.8M12.4 4a5.6 5.6 0 0 1 0 8" />}
                </svg>
                {narrator.speaking ? "Stop" : "Listen"}
              </button>
            ) : null}
          </div>
          <Category problem={problem} />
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
        {narrative.resources.length > 0 ? (
          <section className={styles.card}>
            <h2>Learn more</h2>
            <ul className={styles.links}>
              {narrative.resources.map((resource) => (
                <li key={resource.url}>
                  <a href={resource.url} target="_blank" rel="noreferrer">
                    {resource.title}
                  </a>
                  <span>{resource.note}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
