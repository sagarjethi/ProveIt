import { use, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Problem, ProblemId } from "../problems/catalog";
import { VISUALS } from "../problems/visuals";
import { startTimeFromHash, type Mode } from "../shell/router";
import type { VisualModule } from "../visuals/kit";
import type { SectionProps } from "./ProblemPage";
import { beatAt, findBeat, InspectorSlot, PlayerRedraw, Toggle, useNarrator, Scrubber, Stage, usePlayer, usePlayerValue, useReducedMotion } from "../visuals/kit";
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

  // Read aloud: each beat's text is spoken as the beat starts. If the voice is still
  // going when the beat would end, the timeline waits for it, so words and picture stay together.
  const narrator = useNarrator();
  const [readAloud, setReadAloud] = useState(false);
  const { speak, stop } = narrator;
  const spoken = useRef<string | null>(null);
  const talking = useRef(false);
  const waiting = useRef(false);
  useEffect(() => {
    if (!readAloud) return;
    const speakBeat = (id: string) => {
      const text = problem.narrative.beats.find((b) => b.id === id);
      spoken.current = id;
      if (!text) return;
      talking.current = true;
      speak([text.caption, ...text.body].join(" "), () => {
        talking.current = false;
        if (waiting.current) {
          waiting.current = false;
          player.getState().play();
        }
      });
    };
    const follow = () => {
      const state = player.getState();
      const at = beatAt(state.timeline, state.time);
      if (at.beat.id === spoken.current) return;
      const previous = spoken.current ? findBeat(state.timeline, spoken.current) : undefined;
      const rolledOver = previous !== undefined && state.playing && at.beat.index === previous.index + 1 && at.seconds < 0.4;
      if (rolledOver && talking.current) {
        waiting.current = true;
        state.pause();
        state.seek(previous.end - 0.01);
        return;
      }
      waiting.current = false;
      speakBeat(at.beat.id);
    };
    follow();
    const unsubscribe = player.subscribe(follow);
    return () => {
      unsubscribe();
      stop();
      spoken.current = null;
      talking.current = false;
      waiting.current = false;
    };
  }, [readAloud, player, problem, speak, stop]);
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
              {narrator.supported ? <Toggle label="Read aloud" checked={readAloud} onChange={setReadAloud} /> : null}
            </section>,
            inspector,
          )
        : null}
    </>
  );
}
