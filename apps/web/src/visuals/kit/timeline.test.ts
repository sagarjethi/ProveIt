import { describe, expect, it } from "vitest";
import { createPlayer } from "./player";
import {
  beatAt,
  beatProgress,
  buildTimeline,
  clampTime,
  ease,
  ramp,
  stagger,
} from "./timeline";

const timeline = buildTimeline([
  { id: "drop", duration: 10 },
  { id: "gaps", duration: 5 },
  { id: "claim", duration: 15 },
]);

describe("buildTimeline", () => {
  it("lays beats end to end", () => {
    expect(timeline.duration).toBe(30);
    expect(timeline.beats.map((b) => [b.start, b.end])).toEqual([
      [0, 10],
      [10, 15],
      [15, 30],
    ]);
  });

  it("rejects empty, duplicate and non-positive beats", () => {
    expect(() => buildTimeline([])).toThrow();
    expect(() =>
      buildTimeline([
        { id: "a", duration: 1 },
        { id: "a", duration: 1 },
      ]),
    ).toThrow(/Duplicate/);
    expect(() => buildTimeline([{ id: "a", duration: 0 }])).toThrow(/positive/);
    expect(() => buildTimeline([{ id: "a", duration: Number.NaN }])).toThrow(/positive/);
  });
});

describe("beatAt", () => {
  it("gives a boundary to the beat that starts there", () => {
    expect(beatAt(timeline, 10).beat.id).toBe("gaps");
    expect(beatAt(timeline, 9.999).beat.id).toBe("drop");
  });

  it("gives the very end to the last beat with progress 1", () => {
    const end = beatAt(timeline, 30);
    expect(end.beat.id).toBe("claim");
    expect(end.progress).toBe(1);
  });

  it("clamps out-of-range and NaN times", () => {
    expect(beatAt(timeline, -5).beat.id).toBe("drop");
    expect(beatAt(timeline, 99).beat.id).toBe("claim");
    expect(clampTime(timeline, Number.NaN)).toBe(0);
  });
});

describe("beatProgress", () => {
  it("is 0 before a beat, 1 after it, and linear inside", () => {
    expect(beatProgress(timeline, 3, "gaps")).toBe(0);
    expect(beatProgress(timeline, 12.5, "gaps")).toBe(0.5);
    expect(beatProgress(timeline, 25, "gaps")).toBe(1);
  });

  it("throws on an unknown beat so typos fail loudly", () => {
    expect(() => beatProgress(timeline, 0, "nope")).toThrow(/Unknown beat/);
  });
});

describe("ramp, stagger and ease", () => {
  it("ramp clamps and handles a zero-width window as a step", () => {
    expect(ramp(0.25, 0.2, 0.3)).toBeCloseTo(0.5);
    expect(ramp(0, 0.2, 0.3)).toBe(0);
    expect(ramp(1, 0.2, 0.3)).toBe(1);
    expect(ramp(0.4, 0.5, 0.5)).toBe(0);
    expect(ramp(0.5, 0.5, 0.5)).toBe(1);
  });

  it("stagger starts items in order and finishes all of them", () => {
    const at = (p: number) => [0, 1, 2, 3].map((i) => stagger(p, i, 4));
    expect(at(0)).toEqual([0, 0, 0, 0]);
    expect(at(1)).toEqual([1, 1, 1, 1]);
    const mid = at(0.4);
    expect(mid[0]).toBeGreaterThan(mid[1] as number);
    expect(mid[1]).toBeGreaterThan(mid[2] as number);
  });

  it("easings fix both ends and are monotonic", () => {
    for (const fn of Object.values(ease)) {
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      expect(fn(-1)).toBe(0);
      expect(fn(2)).toBe(1);
      let prev = 0;
      for (let k = 0; k <= 1; k += 0.05) {
        expect(fn(k)).toBeGreaterThanOrEqual(prev);
        prev = fn(k);
      }
    }
  });
});

describe("player", () => {
  it("only advances while playing, scaled by speed", () => {
    const player = createPlayer(timeline);
    player.getState().tick(1);
    expect(player.getState().time).toBe(0);
    player.getState().play();
    player.getState().setSpeed(2);
    player.getState().tick(1.5);
    expect(player.getState().time).toBe(3);
  });

  it("stops exactly at the end and restarts on play", () => {
    const player = createPlayer(timeline);
    player.getState().seek(29.5);
    player.getState().play();
    player.getState().tick(5);
    expect(player.getState().time).toBe(30);
    expect(player.getState().playing).toBe(false);
    player.getState().play();
    expect(player.getState().time).toBe(0);
  });

  it("seeking keeps the playing state and clamps", () => {
    const player = createPlayer(timeline);
    player.getState().seek(500);
    expect(player.getState().time).toBe(30);
    expect(player.getState().playing).toBe(false);
    player.getState().play();
    player.getState().seekBeat("gaps");
    expect(player.getState().time).toBe(10);
    expect(player.getState().playing).toBe(true);
  });

  it("steps between beats; stepping back mid-beat returns to its start", () => {
    const player = createPlayer(timeline);
    player.getState().seek(12);
    player.getState().stepBeat(-1);
    expect(player.getState().time).toBe(10);
    player.getState().stepBeat(-1);
    expect(player.getState().time).toBe(0);
    player.getState().stepBeat(-1);
    expect(player.getState().time).toBe(0);
    player.getState().stepBeat(1);
    expect(player.getState().time).toBe(10);
    player.getState().seek(20);
    player.getState().stepBeat(1);
    expect(player.getState().time).toBe(30);
  });

  it("gives the same state for the same time regardless of how it got there", () => {
    const a = createPlayer(timeline);
    const b = createPlayer(timeline);
    a.getState().play();
    for (let i = 0; i < 125; i++) a.getState().tick(0.1);
    b.getState().seek(a.getState().time);
    expect(beatAt(timeline, b.getState().time)).toEqual(beatAt(timeline, a.getState().time));
  });
});
