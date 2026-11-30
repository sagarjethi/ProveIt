/**
 * Deterministic timeline for Explain sequences.
 *
 * A timeline is a list of beats laid end to end. Scenes are pure functions of the
 * timeline position `t` (seconds), so scrubbing backward is as exact as playing forward.
 * Nothing here touches the DOM, React or three.js.
 */

export interface BeatSpec {
  /** Stable id; must match a `## beat: <id>` section in the problem's narrative. */
  readonly id: string;
  /** Length of the beat in seconds at speed 1. */
  readonly duration: number;
}

export interface Beat extends BeatSpec {
  readonly index: number;
  readonly start: number;
  readonly end: number;
}

export interface Timeline {
  readonly beats: readonly Beat[];
  readonly duration: number;
}

export interface BeatPosition {
  readonly beat: Beat;
  /** Seconds since the start of the beat. */
  readonly seconds: number;
  /** 0 at the start of the beat, 1 at its end. */
  readonly progress: number;
}

export function buildTimeline(specs: readonly BeatSpec[]): Timeline {
  if (specs.length === 0) throw new Error("A timeline needs at least one beat.");
  const seen = new Set<string>();
  const beats: Beat[] = [];
  let cursor = 0;
  for (const [index, spec] of specs.entries()) {
    if (!(spec.duration > 0) || !Number.isFinite(spec.duration)) {
      throw new Error(`Beat "${spec.id}" needs a positive finite duration.`);
    }
    if (seen.has(spec.id)) throw new Error(`Duplicate beat id "${spec.id}".`);
    seen.add(spec.id);
    beats.push({ ...spec, index, start: cursor, end: cursor + spec.duration });
    cursor += spec.duration;
  }
  return { beats, duration: cursor };
}

export function clampTime(timeline: Timeline, t: number): number {
  if (Number.isNaN(t)) return 0;
  return Math.min(timeline.duration, Math.max(0, t));
}

/** The beat containing `t`. A boundary belongs to the beat that starts there; the very end belongs to the last beat. */
export function beatAt(timeline: Timeline, t: number): BeatPosition {
  const time = clampTime(timeline, t);
  const last = timeline.beats[timeline.beats.length - 1] as Beat;
  const beat = timeline.beats.find((b) => time < b.end) ?? last;
  const seconds = time - beat.start;
  return { beat, seconds, progress: seconds / beat.duration };
}

export function findBeat(timeline: Timeline, id: string): Beat {
  const beat = timeline.beats.find((b) => b.id === id);
  if (!beat) throw new Error(`Unknown beat "${id}".`);
  return beat;
}

/**
 * Progress of beat `id` at time `t`: 0 before it starts, 1 after it ends.
 * This is the main tool for scenes: `const bend = ease(beatProgress(tl, t, "bend"))`.
 */
export function beatProgress(timeline: Timeline, t: number, id: string): number {
  const beat = findBeat(timeline, id);
  return clamp01((t - beat.start) / beat.duration);
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** Linear ramp from 0 at `from` to 1 at `to`, clamped. Use it to stage sub-steps inside a beat. */
export function ramp(x: number, from: number, to: number): number {
  if (to === from) return x >= to ? 1 : 0;
  return clamp01((x - from) / (to - from));
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

/**
 * Staggered ramp for item `index` of `count`: items start one after another and each
 * takes `overlap` times longer than its slot, so neighbours overlap smoothly.
 */
export function stagger(progress: number, index: number, count: number, overlap = 2): number {
  if (count <= 1) return clamp01(progress);
  const slot = 1 / (count - 1 + overlap);
  const start = index * slot;
  return ramp(progress, start, start + overlap * slot);
}

export const ease = {
  linear: (k: number) => clamp01(k),
  /** Smooth start and stop; the default for deliberate moves. */
  inOut: (k: number) => {
    const x = clamp01(k);
    return x * x * x * (x * (x * 6 - 15) + 10);
  },
  out: (k: number) => 1 - (1 - clamp01(k)) ** 3,
  in: (k: number) => clamp01(k) ** 3,
} as const;
