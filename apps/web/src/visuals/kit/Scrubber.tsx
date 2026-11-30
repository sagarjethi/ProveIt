import type { CSSProperties } from "react";
import { usePlayerValue } from "./hooks";
import { SPEEDS, type Player } from "./player";
import { beatAt } from "./timeline";
import styles from "./Scrubber.module.css";

export interface ScrubberProps {
  readonly player: Player;
  /** Display name for each beat id, shown under the ruler. */
  readonly beatNames: Readonly<Record<string, string>>;
}

/**
 * The timeline as a ruler: one segment per beat, a tick per second, and a playhead you
 * can drag in either direction. The range input is the real control, so keyboard and
 * screen-reader support come from the platform.
 */
export function Scrubber({ player, beatNames }: ScrubberProps) {
  const time = usePlayerValue(player, (s) => s.time);
  const playing = usePlayerValue(player, (s) => s.playing);
  const speed = usePlayerValue(player, (s) => s.speed);
  const { timeline, toggle, seek, seekBeat, stepBeat, setSpeed } = player.getState();
  const current = beatAt(timeline, time);
  const nameOf = (id: string) => beatNames[id] ?? id;
  const atEnd = time >= timeline.duration;

  return (
    <div className={styles.scrubber} style={{ "--progress": time / timeline.duration } as CSSProperties}>
      <div className={styles.transport}>
        <button type="button" className={styles.play} onClick={toggle} aria-label={playing ? "Pause" : atEnd ? "Replay" : "Play"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {playing ? (
              <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
            ) : atEnd ? (
              <path d="M12 5a7 7 0 1 1-6.7 9h2.1A5 5 0 1 0 12 7v3L7.5 6 12 2z" />
            ) : (
              <path d="M8 5v14l11-7z" />
            )}
          </svg>
        </button>
        <button type="button" className={styles.step} onClick={() => stepBeat(-1)} aria-label="Previous beat">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 5h2v14H6zM19 5v14L9 12z" />
          </svg>
        </button>
        <button type="button" className={styles.step} onClick={() => stepBeat(1)} aria-label="Next beat">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M16 5h2v14h-2zM5 5v14l10-7z" />
          </svg>
        </button>
      </div>

      <div className={styles.ruler}>
        <div className={styles.track}>
          <div className={styles.segments} aria-hidden="true">
            {timeline.beats.map((beat) => (
              <span
                key={beat.id}
                className={styles.segment}
                data-state={beat.index < current.beat.index ? "past" : beat.index === current.beat.index ? "current" : "ahead"}
                style={{ flexGrow: beat.duration, "--seconds": beat.duration } as CSSProperties}
              />
            ))}
          </div>
          <div className={styles.playhead} aria-hidden="true" />
          <input
            className={styles.range}
            type="range"
            min={0}
            max={timeline.duration}
            step={0.01}
            value={time}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Explanation timeline"
            aria-valuetext={`${nameOf(current.beat.id)}, ${Math.round(time)} of ${Math.round(timeline.duration)} seconds`}
          />
        </div>
        <div className={styles.beats}>
          {timeline.beats.map((beat) => (
            <button
              key={beat.id}
              type="button"
              className={styles.beat}
              style={{ flexGrow: beat.duration }}
              aria-current={beat.index === current.beat.index ? "step" : undefined}
              onClick={() => seekBeat(beat.id)}
            >
              {nameOf(beat.id)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.speed} role="group" aria-label="Playback speed">
        {SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.speedOption}
            aria-pressed={option === speed}
            onClick={() => setSpeed(option)}
          >
            {option}×
          </button>
        ))}
      </div>
    </div>
  );
}
