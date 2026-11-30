import { describe as suite, expect, it } from "vitest";
import {
  BELLS,
  BELL_DISTANCES,
  GAPS,
  STOP,
  TICK_SECONDS,
  TOUR,
  TOUR_AWAY_AT,
  TOUR_SECONDS,
  TRACK,
  bellDistance,
  bellsPassed,
  describe,
  distanceAt,
  gapOf,
  kickOf,
  readingAt,
  readoutOf,
  speedAt,
  strikeTick,
  strikesBetween,
  studsPassed,
  swingAt,
  tickAt,
  tourAt,
} from "./model";

/** The en and em dash, written as code points so neither character appears in the source. */
const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);

const bells = Array.from({ length: BELLS }, (_, index) => index + 1);

suite("ball position from time", () => {
  it("starts at rest at the release point", () => {
    expect(distanceAt(0)).toBe(0);
    expect(speedAt(0)).toBe(0);
  });

  it("covers the square of the time", () => {
    expect([0, 1, 2, 3, 4, 5].map(distanceAt)).toEqual([0, 1, 4, 9, 16, 25]);
    expect(distanceAt(2.5)).toBeCloseTo(6.25, 12);
  });

  it("gains the same speed every tick (constant acceleration)", () => {
    const gains = bells.map((tick) => speedAt(tick) - speedAt(tick - 1));
    expect(new Set(gains).size).toBe(1);
  });

  it("has speed equal to the slope of distance", () => {
    const h = 1e-6;
    for (const tick of [0.5, 1, 2.75, 4]) {
      expect((distanceAt(tick + h) - distanceAt(tick - h)) / (2 * h)).toBeCloseTo(speedAt(tick), 6);
    }
  });

  it("inverts: tickAt undoes distanceAt", () => {
    for (const tick of [0, 0.3, 1, 2.2, 5]) expect(tickAt(distanceAt(tick))).toBeCloseTo(tick, 12);
    expect(tickAt(-3)).toBe(0);
  });
});

suite("bells", () => {
  it("hang at the squares", () => {
    expect(BELL_DISTANCES).toEqual([1, 4, 9, 16, 25]);
    for (const bell of bells) expect(bellDistance(bell)).toBe(bell * bell);
    expect(TRACK).toBe(BELLS * BELLS);
  });

  it("ring at equally spaced times", () => {
    const times = bells.map(strikeTick);
    expect(times).toEqual([1, 2, 3, 4, 5]);
    const waits = times.map((time, index) => time - (index === 0 ? 0 : (times[index - 1] ?? 0)));
    expect(new Set(waits)).toEqual(new Set([1]));
  });

  it("are separated by the odd numbers: gap k is 2k - 1", () => {
    expect(GAPS).toEqual([1, 3, 5, 7, 9]);
    for (let bell = 1; bell <= 40; bell++) expect(gapOf(bell)).toBe(2 * bell - 1);
  });

  it("add up: the first n odd gaps total n times n", () => {
    let total = 0;
    for (let bell = 1; bell <= 40; bell++) {
      total += gapOf(bell);
      expect(total).toBe(bell * bell);
    }
  });

  it("count as passed from the moment the ball is under them", () => {
    expect(bellsPassed(0)).toBe(0);
    expect(bellsPassed(0.999)).toBe(0);
    expect(bellsPassed(1)).toBe(1);
    expect(bellsPassed(8.99)).toBe(2);
    expect(bellsPassed(9)).toBe(3);
    expect(bellsPassed(STOP)).toBe(BELLS);
  });
});

suite("strikes while moving", () => {
  it("lists bells in the order the ball meets them, downhill", () => {
    expect(strikesBetween(0, 10)).toEqual([
      { bell: 1, direction: 1 },
      { bell: 2, direction: 1 },
      { bell: 3, direction: 1 },
    ]);
  });

  it("lists them in reverse when the ball is pushed back", () => {
    expect(strikesBetween(10, 0.5)).toEqual([
      { bell: 3, direction: -1 },
      { bell: 2, direction: -1 },
      { bell: 1, direction: -1 },
    ]);
  });

  it("strikes each bell once across consecutive steps", () => {
    const hits: number[] = [];
    let at = 0;
    for (let step = 1; step <= 600; step++) {
      const next = distanceAt((step / 600) * tickAt(STOP));
      hits.push(...strikesBetween(at, next).map((strike) => strike.bell));
      at = next;
    }
    expect(hits).toEqual(bells);
  });

  it("is empty when the ball does not move or passes no bell", () => {
    expect(strikesBetween(4, 4)).toEqual([]);
    expect(strikesBetween(4.1, 8.9)).toEqual([]);
  });
});

suite("readout", () => {
  it("prints the last bell, its gap and the running total", () => {
    expect(readoutOf(0)).toBe("tick 0 - gap 0 - total 0");
    expect(readoutOf(1)).toBe("tick 1 - gap 1 - total 1");
    expect(readoutOf(9)).toBe("tick 3 - gap 5 - total 9");
    expect(readoutOf(12.25)).toBe("tick 3 - gap 5 - total 9");
    expect(readoutOf(STOP)).toBe("tick 5 - gap 9 - total 25");
  });

  it("keeps total equal to tick squared and gap equal to 2 tick - 1", () => {
    for (let distance = 1; distance <= STOP; distance += 0.37) {
      const { tick, gap, total } = readingAt(distance);
      expect(total).toBe(tick * tick);
      expect(gap).toBe(2 * tick - 1);
    }
  });

  it("uses a plain hyphen and no long dash", () => {
    expect(readoutOf(16)).not.toMatch(LONG_DASH);
    expect(describe(16)).not.toMatch(LONG_DASH);
  });

  it("describes the state in words with the sum spelled out", () => {
    expect(describe(0.5)).toBe("The ball is before the first bell.");
    expect(describe(1)).toContain("1 bell has rung");
    expect(describe(9)).toContain("1 + 3 + 5 = 3 times 3");
  });

  it("lights one stud per unit as the ball's centre rolls over it", () => {
    expect(studsPassed(0)).toBe(0);
    expect(studsPassed(0.49)).toBe(0);
    expect(studsPassed(0.5)).toBe(1);
    for (const bell of bells) expect(studsPassed(bellDistance(bell))).toBe(bell * bell);
    expect(studsPassed(STOP)).toBe(TRACK);
  });
});

suite("clock and bells", () => {
  it("reaches an extreme on every whole tick, alternating sides", () => {
    expect(swingAt(0)).toBe(1);
    for (const bell of bells) expect(swingAt(strikeTick(bell))).toBeCloseTo(bell % 2 ? -1 : 1, 12);
  });

  it("passes the middle half way between bells", () => {
    for (const bell of bells) expect(swingAt(bell - 0.5)).toBeCloseTo(0, 12);
  });

  it("swings a bell further the faster it is struck, up to a limit", () => {
    const swings = bells.map((bell) => kickOf(speedAt(strikeTick(bell))));
    for (let index = 1; index < swings.length; index++) {
      expect(swings[index]).toBeGreaterThanOrEqual(swings[index - 1] ?? 0);
    }
    expect(kickOf(1000)).toBe(0.5);
    expect(kickOf(-4)).toBe(kickOf(4));
  });
});

suite("idle loop", () => {
  it("holds the ball at the top, then lets it go", () => {
    expect(tourAt(0)).toMatchObject({ distance: 0, held: true, present: true });
    expect(tourAt(TOUR.hold - TOUR.lead / 2)).toMatchObject({ distance: 0, held: false });
    expect(tourAt(TOUR.hold).distance).toBe(0);
  });

  it("rings each bell one tick apart in screen time", () => {
    for (const bell of bells) {
      const frame = tourAt(TOUR.hold + bell * TICK_SECONDS);
      expect(frame.distance).toBeCloseTo(bellDistance(bell), 9);
      expect(frame.tick).toBeCloseTo(bell, 9);
    }
  });

  it("never moves the ball backwards and stops it at the felt", () => {
    let last = 0;
    for (let seconds = 0; seconds < TOUR_AWAY_AT; seconds += 1 / 60) {
      const { distance } = tourAt(seconds);
      expect(distance).toBeGreaterThanOrEqual(last);
      expect(distance).toBeLessThanOrEqual(STOP);
      last = distance;
    }
    expect(last).toBe(STOP);
  });

  it("lifts the ball away before starting again, and repeats", () => {
    expect(tourAt(TOUR_AWAY_AT - 0.01).present).toBe(true);
    expect(tourAt(TOUR_AWAY_AT + 0.01).present).toBe(false);
    expect(tourAt(TOUR_SECONDS + 0.4)).toEqual(tourAt(0.4));
  });
});
