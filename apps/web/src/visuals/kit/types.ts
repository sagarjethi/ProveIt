import type { ComponentType } from "react";
import type { Player } from "./player";

export interface ExplainProps {
  /** The timeline player. Read `time` from it; never keep your own clock. */
  readonly player: Player;
  /** True when the viewer asked for reduced motion: replace camera flights with cuts. */
  readonly reducedMotion: boolean;
}

export interface BreakItProps {
  /** Challenge text from the narrative's `break-it` section. */
  readonly challenge: readonly string[];
  /** Honesty lines from the narrative, shown by the HUD once a case has been tried. */
  readonly honesty: readonly string[];
}

/**
 * What every problem visual exports as its default export.
 *
 * The timeline is built from the pack's `level.explain.beats`, so a visual never
 * declares durations. It refers to beats by id through `beatProgress`, which throws
 * on an unknown id.
 *
 * - `Explain` renders three.js content only. The shell wraps it in the kit `Stage`
 *   and supplies the scrubber and captions. It must be a pure function of the
 *   player's time so scrubbing is exact.
 * - `Explore` and `BreakIt` are whole sections: they compose their own `Stage`,
 *   controls and readouts from the kit.
 */
export interface VisualModule {
  readonly Explain: ComponentType<ExplainProps>;
  readonly Explore: ComponentType;
  readonly BreakIt: ComponentType<BreakItProps>;
  /**
   * Optional game: a whole section like `Explore`, scored with `useRounds` and `GameHud`.
   * A good game makes the viewer use the invariant to win, for example by predicting
   * the next state before it is shown.
   */
  readonly Game?: ComponentType;
}
