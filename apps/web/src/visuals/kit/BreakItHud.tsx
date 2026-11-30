import { useCallback, useState } from "react";
import styles from "./BreakItHud.module.css";

export interface CaseCounter {
  readonly tried: number;
  readonly counterexamples: number;
  /** Record one tried case. Pass `true` only if it genuinely contradicts the claim. */
  record(isCounterexample?: boolean): void;
  reset(): void;
}

/** Counts the cases a viewer has tried in Break it mode. */
export function useCaseCounter(): CaseCounter {
  const [state, setState] = useState({ tried: 0, counterexamples: 0 });
  const record = useCallback((isCounterexample = false) => {
    setState((s) => ({
      tried: s.tried + 1,
      counterexamples: s.counterexamples + (isCounterexample ? 1 : 0),
    }));
  }, []);
  const reset = useCallback(() => setState({ tried: 0, counterexamples: 0 }), []);
  return { ...state, record, reset };
}

export interface BreakItHudProps {
  readonly counter: Pick<CaseCounter, "tried" | "counterexamples">;
  /** Honesty lines from the narrative, shown once at least one case has been tried. */
  readonly honesty: readonly string[];
}

/**
 * The Break it scoreboard. It never congratulates the viewer for "confirming" the claim:
 * it reports what was tried, then says plainly that trying cases is not what settles it.
 */
export function BreakItHud({ counter, honesty }: BreakItHudProps) {
  const { tried, counterexamples } = counter;
  return (
    <div className={styles.hud}>
      <dl className={styles.counts} aria-live="polite">
        <div>
          <dt>Cases tried</dt>
          <dd>{tried.toLocaleString("en")}</dd>
        </div>
        <div>
          <dt>Counterexamples found</dt>
          <dd data-found={counterexamples > 0}>{counterexamples.toLocaleString("en")}</dd>
        </div>
      </dl>
      {tried > 0 ? (
        <p className={styles.honesty}>{honesty.join(" ")}</p>
      ) : (
        <p className={styles.honesty}>Nothing tried yet.</p>
      )}
    </div>
  );
}
