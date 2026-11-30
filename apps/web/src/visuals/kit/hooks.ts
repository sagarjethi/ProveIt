import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createPlayer, startClock, type Player, type PlayerState } from "./player";
import { buildTimeline, type BeatSpec } from "./timeline";

/** Create a player for a list of beats and drive it from requestAnimationFrame while mounted. */
export function usePlayer(beats: readonly BeatSpec[]): Player {
  const player = useMemo(() => createPlayer(buildTimeline(beats)), [beats]);
  useEffect(() => startClock(player), [player]);
  return player;
}

/** Subscribe a component to one slice of the player. Selecting `time` re-renders every frame while playing. */
export function usePlayerValue<T>(player: Player, select: (state: PlayerState) => T): T {
  return useSyncExternalStore(
    player.subscribe,
    () => select(player.getState()),
    () => select(player.getInitialState()),
  );
}

/** Current timeline time in seconds. Scenes derive everything they draw from this. */
export function usePlayerTime(player: Player): number {
  return usePlayerValue(player, (s) => s.time);
}

const REDUCED = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}
