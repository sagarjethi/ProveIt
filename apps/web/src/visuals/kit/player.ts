import { createStore, type StoreApi } from "zustand/vanilla";
import { beatAt, clampTime, findBeat, type Beat, type Timeline } from "./timeline";

export const SPEEDS = [0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

export interface PlayerState {
  readonly timeline: Timeline;
  /** Position in seconds. The single source of truth every scene reads. */
  readonly time: number;
  readonly playing: boolean;
  readonly speed: Speed;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Jump to a time in seconds. Does not change the playing state. */
  seek(time: number): void;
  /** Jump to the start of a beat by id. */
  seekBeat(id: string): void;
  /** Jump to the start of the previous (-1) or next (+1) beat. */
  stepBeat(direction: -1 | 1): void;
  setSpeed(speed: Speed): void;
  /** Advance by `dt` real seconds if playing. Called once per animation frame by the clock. */
  tick(dt: number): void;
}

export type Player = StoreApi<PlayerState>;

export function createPlayer(timeline: Timeline): Player {
  return createStore<PlayerState>((set, get) => ({
    timeline,
    time: 0,
    playing: false,
    speed: 1,
    play: () => {
      const { time } = get();
      // Pressing play at the end restarts, like every media player.
      set({ playing: true, time: time >= timeline.duration ? 0 : time });
    },
    pause: () => set({ playing: false }),
    toggle: () => (get().playing ? get().pause() : get().play()),
    seek: (time) => set({ time: clampTime(timeline, time) }),
    seekBeat: (id) => set({ time: findBeat(timeline, id).start }),
    stepBeat: (direction) => {
      const { time } = get();
      const current = beatAt(timeline, time);
      let target: Beat | undefined;
      if (direction === 1) {
        target = timeline.beats[current.beat.index + 1];
        if (!target) return set({ time: timeline.duration });
      } else {
        // Going back from the middle of a beat returns to its start first.
        target =
          current.seconds > 0.5 ? current.beat : (timeline.beats[current.beat.index - 1] ?? current.beat);
      }
      set({ time: target.start });
    },
    setSpeed: (speed) => set({ speed }),
    tick: (dt) => {
      const { playing, time, speed } = get();
      if (!playing || !(dt > 0)) return;
      const next = time + dt * speed;
      if (next >= timeline.duration) set({ time: timeline.duration, playing: false });
      else set({ time: next });
    },
  }));
}

/**
 * Drive a player from requestAnimationFrame. Returns a stop function.
 * The frame delta is capped so a background tab does not jump the timeline on return.
 */
export function startClock(player: Player, maxDelta = 0.1): () => void {
  let frame = 0;
  let last: number | undefined;
  const loop = (now: number) => {
    if (last !== undefined) player.getState().tick(Math.min((now - last) / 1000, maxDelta));
    last = now;
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(frame);
}
