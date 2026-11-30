import { describe, expect, it } from "vitest";
import {
  canReachHoopHeight,
  energyAtCrossing,
  flightEnd,
  hoopCrossing,
  hoopEnergy,
  launchEnergy,
  launchFor,
  MASS,
  MAX_SPEED,
  minEnergyForHeight,
  missLine,
  passesThroughHoop,
  playbackRate,
  positionAt,
  PULL_MAX,
  pullFromVector,
  pullOffset,
  roundAt,
  roundLine,
  scoreForShot,
  SLING_ROUNDS,
  speedOf,
  type Pull,
  type SlingRound,
} from "./projectile-game-model";
import { flightTime } from "./projectile-model";

const earth = roundAt(1);

describe("pull to launch", () => {
  it("launches opposite the pull, with speed proportional to the pull length", () => {
    const pull = pullFromVector(-1.5, -1.5);
    expect(pull.angleDeg).toBeCloseTo(45, 9);
    expect(pull.strength).toBeCloseTo(Math.hypot(1.5, 1.5) / PULL_MAX, 9);
    expect(speedOf(pull)).toBeCloseTo(pull.strength * MAX_SPEED, 9);
    expect(speedOf(pullFromVector(-1, 0))).toBeCloseTo(speedOf(pullFromVector(-2, 0)) / 2, 9);
  });

  it("clamps the pull length to a full pull", () => {
    const pull = pullFromVector(-30, -40);
    expect(pull.strength).toBe(1);
    expect(speedOf(pull)).toBe(MAX_SPEED);
    expect(pull.angleDeg).toBeCloseTo((Math.atan2(40, 30) * 180) / Math.PI, 9);
  });

  it("keeps the launch between flat and straight up", () => {
    expect(pullFromVector(2, -1).angleDeg).toBe(90);
    expect(pullFromVector(-2, 1).angleDeg).toBe(0);
    expect(pullFromVector(1, 1).angleDeg).toBe(45);
    expect(pullFromVector(0, 0)).toEqual({ strength: 0, angleDeg: 45 });
  });

  it("places the pulled ball where a drag to that place gives the same pull back", () => {
    const pull: Pull = { strength: 0.6, angleDeg: 30 };
    const offset = pullOffset(pull);
    const again = pullFromVector(offset.x, offset.y);
    expect(again.strength).toBeCloseTo(0.6, 9);
    expect(again.angleDeg).toBeCloseTo(30, 9);
  });
});

describe("flight", () => {
  it("gives the position at a time from the closed form", () => {
    const launch = launchFor(earth, { strength: 0.5, angleDeg: 60 });
    const t = 0.7;
    const p = positionAt(launch, t);
    expect(p.x).toBeCloseTo(15 * Math.cos(Math.PI / 3) * t, 9);
    expect(p.y).toBeCloseTo(15 * Math.sin(Math.PI / 3) * t - (9.81 * t * t) / 2, 9);
    expect(positionAt(launch, 0)).toEqual({ x: 0, y: 0 });
  });

  it("ends a shot at the landing or at the edge of the field, whichever is first", () => {
    const short = launchFor(earth, { strength: 0.3, angleDeg: 45 });
    expect(flightEnd(earth, short)).toBeCloseTo(flightTime(short), 9);
    const long = launchFor(earth, { strength: 1, angleDeg: 45 });
    expect(positionAt(long, flightEnd(earth, long)).x).toBeCloseTo(earth.span, 9);
    const up = launchFor(earth, { strength: 0.5, angleDeg: 90 });
    expect(flightEnd(earth, up)).toBeCloseTo(flightTime(up), 9);
  });
});

describe("the hoop", () => {
  const round: SlingRound = { ...earth, hoop: { x: 12, y: 3, radius: 1.8 } };

  it("tells a hit from a pass above, a pass below and a ball that lands first", () => {
    expect(hoopCrossing(round, launchFor(round, { strength: 0.42, angleDeg: 45 })).kind).toBe("hit");
    expect(hoopCrossing(round, launchFor(round, { strength: 0.9, angleDeg: 60 })).kind).toBe("high");
    expect(hoopCrossing(round, launchFor(round, { strength: 0.5, angleDeg: 20 })).kind).toBe("low");
    expect(hoopCrossing(round, launchFor(round, { strength: 0.2, angleDeg: 45 })).kind).toBe("short");
    expect(hoopCrossing(round, launchFor(round, { strength: 0.8, angleDeg: 90 })).kind).toBe("short");
    expect(hoopCrossing(round, launchFor(round, { strength: 0, angleDeg: 45 })).kind).toBe("short");
  });

  it("measures the crossing at the hoop's own distance", () => {
    const launch = launchFor(round, { strength: 0.42, angleDeg: 45 });
    const crossing = hoopCrossing(round, launch);
    expect(crossing.t).toBeDefined();
    const at = positionAt(launch, crossing.t ?? 0);
    expect(at.x).toBeCloseTo(round.hoop.x, 9);
    expect(at.y).toBeCloseTo(crossing.y ?? Number.NaN, 9);
    expect(Math.abs(at.y - round.hoop.y)).toBeLessThanOrEqual(round.hoop.radius);
  });

  it("counts the edge of the hoop as a miss just outside the radius", () => {
    const launch = launchFor(round, { strength: 0.42, angleDeg: 45 });
    const y = hoopCrossing(round, launch).y ?? 0;
    const tight: SlingRound = { ...round, hoop: { x: 12, y: y + 0.5, radius: 0.49 } };
    const loose: SlingRound = { ...round, hoop: { x: 12, y: y + 0.5, radius: 0.51 } };
    expect(hoopCrossing(tight, launch).kind).toBe("low");
    expect(hoopCrossing(loose, launch).kind).toBe("hit");
  });
});

describe("energy", () => {
  it("needs m g h to reach a height", () => {
    expect(minEnergyForHeight(9.81, 10)).toBeCloseTo(MASS * 98.1, 9);
    expect(hoopEnergy(roundAt(5))).toBeCloseTo(248, 9);
    expect(hoopEnergy(roundAt(5)) / hoopEnergy(roundAt(2))).toBeCloseTo(24.8 / 9.81, 9);
  });

  it("cannot pass a hoop whose height costs more than the launch energy, at any angle", () => {
    const round = roundAt(2);
    const weak: Pull = { strength: 0.4, angleDeg: 45 };
    expect(launchEnergy(weak)).toBeLessThan(hoopEnergy(round));
    expect(canReachHoopHeight(round, weak)).toBe(false);
    for (let angleDeg = 0; angleDeg <= 90; angleDeg++) {
      const crossing = hoopCrossing(round, launchFor(round, { strength: 0.4, angleDeg }));
      expect(crossing.y ?? 0).toBeLessThan(round.hoop.y);
    }
  });

  it("has the same total at launch and at the hoop crossing", () => {
    for (const round of SLING_ROUNDS) {
      for (const pull of [round.solution, { strength: 1, angleDeg: 70 }, { strength: 0.63, angleDeg: 38 }]) {
        const launch = launchFor(round, pull);
        const energy = energyAtCrossing(round, launch);
        if (energy === undefined) continue;
        expect(Math.abs(energy.total - launchEnergy(pull))).toBeLessThan(1e-9 * Math.max(1, launchEnergy(pull)));
        expect(energy.kinetic + energy.potential).toBe(energy.total);
      }
    }
  });

  it("crosses the hoop in every round's solution, so the energy check above is never skipped there", () => {
    for (const round of SLING_ROUNDS) {
      expect(energyAtCrossing(round, launchFor(round, round.solution))).toBeDefined();
    }
  });
});

describe("the round table", () => {
  it("has five rounds: three on Earth, then the Moon, then Jupiter", () => {
    expect(SLING_ROUNDS.map((r) => r.place)).toEqual(["Earth", "Earth", "Earth", "The Moon", "Jupiter"]);
    expect(SLING_ROUNDS.map((r) => r.gravity)).toEqual([9.81, 9.81, 9.81, 1.6, 24.8]);
  });

  it("can be won in every round within a full pull", () => {
    for (const round of SLING_ROUNDS) {
      expect(round.solution.strength).toBeGreaterThan(0);
      expect(round.solution.strength).toBeLessThanOrEqual(1);
      expect(passesThroughHoop(round, round.solution)).toBe(true);
      expect(canReachHoopHeight(round, round.solution)).toBe(true);
    }
  });

  it("keeps every hoop inside the field and clear of the ground", () => {
    for (const round of SLING_ROUNDS) {
      expect(round.hoop.x + round.hoop.radius).toBeLessThan(round.span);
      expect(round.hoop.y - round.hoop.radius).toBeGreaterThan(0);
    }
  });

  it("makes the same pull go much further on the Moon than on Earth", () => {
    const pull: Pull = { strength: 0.5, angleDeg: 45 };
    const range = (round: SlingRound) => positionAt(launchFor(round, pull), flightTime(launchFor(round, pull))).x;
    expect(range(roundAt(4)) / range(roundAt(3))).toBeCloseTo(9.81 / 1.6, 9);
  });

  it("plays every round at real time or faster", () => {
    for (const round of SLING_ROUNDS) expect(playbackRate(round)).toBeGreaterThanOrEqual(1);
  });

  it("falls back to the first round for a number outside the table", () => {
    expect(roundAt(0)).toBe(SLING_ROUNDS[0]);
    expect(roundAt(99)).toBe(SLING_ROUNDS[0]);
  });
});

describe("scoring and feedback", () => {
  it("scores 100, 70, 40 by shot and nothing after that", () => {
    expect([0, 1, 2, 3].map(scoreForShot)).toEqual([100, 70, 40, 0]);
  });

  it("ties a hit to the energy it used", () => {
    const round = roundAt(2);
    expect(roundLine(round, round.solution, true)).toBe(
      "You launched with 122 J; the hoop's height needed at least 98 J, and the rest stayed as motion.",
    );
  });

  it("says when no angle could have worked", () => {
    const round = roundAt(2);
    expect(roundLine(round, { strength: 0.4, angleDeg: 80 }, false)).toContain("no angle could have reached it");
    expect(missLine(round, { strength: 0.4, angleDeg: 80 })).toContain("cannot lift the ball to the hoop");
  });

  it("says which way an energetic miss missed", () => {
    const round = roundAt(1);
    expect(missLine(round, { strength: 0.9, angleDeg: 60 })).toContain("above the hoop's centre");
    expect(missLine(round, { strength: 0.5, angleDeg: 20 })).toContain("below the hoop's centre");
    expect(missLine(round, { strength: 0.3, angleDeg: 80 })).toContain("came down before");
    expect(roundLine(round, { strength: 0.9, angleDeg: 60 }, false)).toContain("the aim was off");
  });
});
