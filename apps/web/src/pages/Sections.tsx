import { use, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import type { Problem, ProblemId } from "../problems/catalog";
import { VISUALS } from "../problems/visuals";
import { startTimeFromHash, type Mode } from "../shell/router";
import type { VisualModule } from "../visuals/kit";
import type { SectionProps } from "./ProblemPage";
import { beatAt, InspectorSlot, PlayerRedraw, Scrubber, Stage, usePlayer, usePlayerValue, useReducedMotion } from "../visuals/kit";
import styles from "./ProblemPage.module.css";

const titleCase = (id: string) => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, " ");

const loading = new Map<ProblemId, Promise<VisualModule>>();

/** One cached promise per problem, so `use` suspends once and then reads the loaded visual. */
function visualFor(id: ProblemId): Promise<VisualModule> {
  let promise = loading.get(id);
  if (!promise) {
    const load = VISUALS[id];
    if (!load) throw new Error(`No visual registered for "${id}".`);
    promise = load().then((module) => module.default);
    loading.set(id, promise);
  }
  return promise;
}

export default function Sections({
  problem,
  mode,
  inspector,
}: {
  readonly problem: Problem;
  readonly mode: Mode;
  readonly inspector: HTMLElement | null;
}) {
  const visual = use(visualFor(problem.id));
  return (
    <InspectorSlot value={inspector}>
      {mode === "explore" ? (
        <visual.Explore />
      ) : mode === "break-it" ? (
        <visual.BreakIt challenge={problem.narrative.breakIt} honesty={problem.narrative.honesty} />
      ) : mode === "play" ? (
        visual.Game ? (
          <visual.Game />
        ) : (
          <p>There is no game for this problem yet.</p>
        )
      ) : (
        <ExplainSection problem={problem} mode={mode} visual={visual} inspector={inspector} />
      )}
    </InspectorSlot>
  );
}

function ExplainSection({ problem, visual, inspector }: SectionProps) {
  const beats = useMemo(
    () => problem.pack.level.explain.beats.map((b) => ({ id: b.label, duration: b.durationSec })),
    [problem],
  );
  const player = usePlayer(beats);
  const reducedMotion = useReducedMotion();
  // A link to a moment opens paused on that moment. Otherwise the explanation starts
  // playing on arrival, unless the viewer asked for reduced motion.
  useEffect(() => {
    const start = startTimeFromHash(window.location.hash);
    if (start !== undefined) player.getState().seek(start);
    else if (!reducedMotion) player.getState().play();
  }, [player, reducedMotion]);
  const beatId = usePlayerValue(player, (s) => beatAt(s.timeline, s.time).beat.id);
  const index = Math.max(0, problem.narrative.beats.findIndex((b) => b.id === beatId));
  const beat = problem.narrative.beats[index];
  const beatNames = useMemo(() => Object.fromEntries(beats.map((b) => [b.id, titleCase(b.id)])), [beats]);

  return (
    <>
      <div className={styles.stage}>
        <Stage
          label={`${problem.narrative.title}: ${beat?.caption ?? ""}`}
          overlay={<p className={styles.caption}>{beat?.caption}</p>}
        >
          <PlayerRedraw player={player} />
          <visual.Explain player={player} reducedMotion={reducedMotion} />
        </Stage>
      </div>
      <div className={styles.dock}>
        <Scrubber player={player} beatNames={beatNames} />
      </div>
      {inspector
        ? createPortal(
            <section className={styles.reading} aria-live="polite">
              <h2>
                Part {index + 1} of {beats.length}: {titleCase(beatId)}
              </h2>
              {beat?.body.map((line) => <p key={line}>{line}</p>)}
            </section>,
            inspector,
          )
        : null}
    </>
  );
}
