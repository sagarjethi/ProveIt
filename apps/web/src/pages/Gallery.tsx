import { Suspense, use, type ComponentType } from "react";
import type { ProblemId } from "@mathsui/core";
import { FIGURES } from "../figures";
import { PROBLEMS, type Problem } from "../problems/catalog";
import { lastVisited, nextStep, stepsDone, useProgress, type ProgressRecord } from "../problems/progress";
import { hasVisual, VISUALS } from "../problems/visuals";
import { MODE_NAMES } from "../shell/AppShell";
import { hrefFor, MODES, type Mode } from "../shell/router";
import { Poster } from "./posters";
import styles from "./Gallery.module.css";

/** What each step asks of the viewer, in one line. Shown once on the home view. */
const STEP_PURPOSE: Record<Mode, string> = {
  explain: "Watch the idea build up, one picture at a time. Drag the timeline to replay any moment.",
  explore: "Move the sliders yourself and see what stays the same.",
  "break-it": "Hunt for a case where the claim fails.",
  play: "Win a short game that you can only beat by using the idea.",
  solve: "See AI agents prove it in Lean, where a compiler checks every step.",
};

type FigureModule = { readonly default: ComponentType };
const figureLoads = new Map<ProblemId, Promise<FigureModule>>();

/** Crafted interactive figure (pure SVG, own chunk) for a problem that has one. Suspends while it loads. */
function CraftedFigure({ id }: { readonly id: ProblemId }) {
  let load = figureLoads.get(id);
  if (!load) {
    load = (FIGURES[id] as () => Promise<FigureModule>)();
    figureLoads.set(id, load);
  }
  const figure = use(load);
  return <figure.default />;
}

/** Warm the 3D chunks for a problem the viewer is about to open. */
function prefetch(id: ProblemId): void {
  void VISUALS[id]?.();
  void import("./Sections");
}

function ProgressBar({ record }: { readonly record: ProgressRecord | undefined }) {
  const done = stepsDone(record);
  return (
    <div className={styles.progress}>
      <span className={styles.track} aria-hidden="true">
        {MODES.map((mode) => (
          <span key={mode} data-done={record?.modes.includes(mode) ?? false} />
        ))}
      </span>
      <span>{done === 0 ? `${MODES.length} steps` : `${done} of ${MODES.length} steps`}</span>
    </div>
  );
}

function Card({ problem, record }: { readonly problem: Problem; readonly record: ProgressRecord | undefined }) {
  const ready = hasVisual(problem.id);
  const body = (
    <>
      <Poster id={problem.id} />
      <div className={styles.cardBody}>
        <p className={styles.subject}>
          {problem.field}, {problem.math.toLowerCase()}
        </p>
        <h3>{problem.narrative.title}</h3>
        <p className={styles.hook}>{problem.pack.scienceHook}</p>
        <div className={styles.cardFoot}>
          {ready ? <ProgressBar record={record} /> : <span className={styles.soon}>Not built yet</span>}
          {ready ? <span className={styles.cta}>{record ? `Continue: ${MODE_NAMES[nextStep(record)]}` : "Start"}</span> : null}
        </div>
      </div>
    </>
  );
  if (!ready) {
    return (
      <li className={styles.card} data-pending="true">
        {body}
      </li>
    );
  }
  return (
    <li className={styles.card}>
      <a
        href={hrefFor({ page: "problem", id: problem.id, mode: record ? nextStep(record) : "explain" })}
        onPointerEnter={() => prefetch(problem.id)}
        onFocus={() => prefetch(problem.id)}
      >
        {body}
      </a>
    </li>
  );
}

export function Gallery() {
  const progress = useProgress();
  const lastId = lastVisited(progress);
  // Lead with the problem in progress, or the gentlest one for a first visit.
  const featured = PROBLEMS.find((p) => p.id === lastId && hasVisual(p.id)) ?? (PROBLEMS.find((p) => hasVisual(p.id)) as Problem);
  const record = progress[featured.id];
  const step = record ? nextStep(record) : "explain";
  const crafted = featured.id in FIGURES;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroText}>
          <h1>
            <span>See it.</span> <span>Try to break it.</span> <span>Watch it get proved.</span>
          </h1>
          <p>
            Each problem here is a real fact from science that rests on one piece of mathematics. You do not need any
            maths background: start with the picture.
          </p>
          <div className={styles.heroAction}>
            <a
              className={styles.primary}
              href={hrefFor({ page: "problem", id: featured.id, mode: step })}
              onPointerEnter={() => prefetch(featured.id)}
              onFocus={() => prefetch(featured.id)}
            >
              {record ? `Continue: ${featured.narrative.title}` : `Start with ${featured.narrative.title}`}
            </a>
            <span>
              {record ? `Next step: ${MODE_NAMES[step]}` : "About five minutes"}
            </span>
          </div>
        </div>
        <div className={styles.heroFigure}>
          {crafted ? (
            <Suspense fallback={<Poster id={featured.id} />}>
              <CraftedFigure id={featured.id} />
            </Suspense>
          ) : (
            <Poster id={featured.id} />
          )}
        </div>
      </section>

      <section className={styles.path} aria-labelledby="path-heading">
        <h2 id="path-heading">Every problem follows the same five steps</h2>
        <ol>
          {MODES.map((mode, index) => (
            <li key={mode}>
              <span className={styles.pathNumber} aria-hidden="true">
                {index + 1}
              </span>
              <strong>{MODE_NAMES[mode]}</strong>
              <span>{STEP_PURPOSE[mode]}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="problems-heading">
        <h2 id="problems-heading">Problems</h2>
        <ul className={styles.grid}>
          {PROBLEMS.map((problem) => (
            <Card key={problem.id} problem={problem} record={progress[problem.id]} />
          ))}
        </ul>
      </section>
    </div>
  );
}
