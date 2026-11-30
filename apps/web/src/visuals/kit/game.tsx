import { useCallback, useState } from "react";
import styles from "./game.module.css";

/** Points a single round can award. */
export const ROUND_MAX = 100;

export interface Rounds {
  /** 1-based number of the round being played. */
  readonly round: number;
  readonly total: number;
  readonly score: number;
  /** Points awarded for the current round, or undefined while it is still being played. */
  readonly lastAward: number | undefined;
  /** Best total score on this device, including the current game once it ends. */
  readonly best: number;
  readonly finished: boolean;
  /** Close the current round with 0 to 100 points. Ignored if the round is already closed. */
  award(points: number): void;
  /** Move to the next round, or finish the game after the last one. */
  next(): void;
  restart(): void;
}

function readBest(key: string): number {
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

/**
 * Round and score keeping for a game. `id` names the game for the best-score record,
 * which is kept on this device only.
 */
export function useRounds(id: string, total: number): Rounds {
  const key = `mathsui.best.${id}`;
  const [state, setState] = useState(() => ({
    round: 1,
    score: 0,
    lastAward: undefined as number | undefined,
    finished: false,
    best: readBest(key),
  }));

  const award = useCallback((points: number) => {
    setState((s) => {
      if (s.lastAward !== undefined || s.finished) return s;
      const earned = Math.round(Math.min(ROUND_MAX, Math.max(0, points)));
      return { ...s, score: s.score + earned, lastAward: earned };
    });
  }, []);

  const next = useCallback(() => {
    setState((s) => {
      if (s.lastAward === undefined || s.finished) return s;
      if (s.round < total) return { ...s, round: s.round + 1, lastAward: undefined };
      const best = Math.max(s.best, s.score);
      try {
        window.localStorage.setItem(key, String(best));
      } catch {
        // Storage can be unavailable (private mode); the game still works without a saved best.
      }
      return { ...s, finished: true, best };
    });
  }, [key, total]);

  const restart = useCallback(() => {
    setState((s) => ({ round: 1, score: 0, lastAward: undefined, finished: false, best: s.best }));
  }, []);

  return { ...state, total, award, next, restart };
}

/** Score for a guess that should land on `target`: full marks when exact, zero at `tolerance` away or more. */
export function closenessScore(guess: number, target: number, tolerance: number): number {
  const miss = Math.abs(guess - target);
  return Math.round(ROUND_MAX * Math.max(0, 1 - miss / tolerance));
}

/** Zero to three stars for a round score. */
export function starsFor(points: number): 0 | 1 | 2 | 3 {
  return points >= 90 ? 3 : points >= 60 ? 2 : points >= 25 ? 1 : 0;
}

function Stars({ count }: { readonly count: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((index) => (
        <svg key={index} viewBox="0 0 20 20" data-on={index < count} aria-hidden="true">
          <path d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8 4.9 17.5l1-5.7-4.1-4 5.7-.8z" />
        </svg>
      ))}
    </span>
  );
}

/** The game scoreboard: round, score, stars for the round just played, and the best score on this device. */
export function GameHud({ rounds }: { readonly rounds: Rounds }) {
  const { round, total, score, best, lastAward, finished } = rounds;
  return (
    <div className={styles.hud}>
      <dl className={styles.counts} aria-live="polite">
        <div>
          <dt>{finished ? "Game over" : "Round"}</dt>
          <dd>
            {round} of {total}
          </dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>{score}</dd>
        </div>
        <div>
          <dt>Best</dt>
          <dd>{best}</dd>
        </div>
      </dl>
      {lastAward !== undefined ? (
        <p className={styles.award}>
          <Stars count={starsFor(lastAward)} />
          <span>{lastAward} points this round</span>
        </p>
      ) : null}
    </div>
  );
}
