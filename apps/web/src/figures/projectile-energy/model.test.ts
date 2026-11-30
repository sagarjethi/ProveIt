import { describe as suite, expect, it } from "vitest";
import {
  CAPACITY,
  FLASHES,
  GRAVITY,
  LAUNCHES,
  SLOW,
  STROKE,
  TOUR,
  TOUR_SECONDS,
  bandsAt,
  behindAt,
  clampMoment,
  describe,
  flashMoment,
  flashesPassed,
  flightTime,
  heightEnergy,
  launchLabel,
  launchOf,
  motionEnergy,
  peakOf,
  positionAt,
  pushTime,
  rangeOf,
  readingAt,
  readoutOf,
  stepMoment,
  totalEnergy,
  tourAt,
  tourAwayAt,
  tourFireAt,
  tourStart,
  velocityAt,
  type Launch,
} from "./model";

/** The en and em dash, written as code points so neither character appears in the source. */
const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);

/** The bench's own launches plus some it never fires: other speeds, angles and masses. */
const MANY: Launch[] = [
  ...LAUNCHES,
  { speed: 3.7, angle: 12, mass: 0.25 },
  { speed: 14, angle: 75, mass: 5 },
  { speed: 6.2, angle: 89, mass: 0.058 },
  { speed: 22, angle: 1, mass: 11.3 },
];

const shares = Array.from({ length: 41 }, (_, index) => index / 40);

suite("the flight", () => {
  it("follows x = v cos(theta) t and y = v sin(theta) t - g t^2 / 2", () => {
    const launch = { speed: 10, angle: 60, mass: 2 };
    const { x, y } = positionAt(launch, 0.5);
    expect(x).toBeCloseTo(10 * 0.5 * 0.5, 12);
    expect(y).toBeCloseTo(10 * (Math.sqrt(3) / 2) * 0.5 - (GRAVITY * 0.25) / 2, 12);
  });

  it("leaves from the launch point at the launch speed", () => {
    for (const launch of MANY) {
      expect(positionAt(launch, 0)).toEqual({ x: 0, y: 0 });
      const [vx, vy] = velocityAt(launch, 0);
      expect(Math.hypot(vx, vy)).toBeCloseTo(launch.speed, 12);
    }
  });

  it("lands back at the launch height at T = 2 v sin(theta) / g", () => {
    for (const launch of MANY) {
      const landing = flightTime(launch);
      expect(landing).toBeCloseTo(
        (2 * launch.speed * Math.sin((launch.angle * Math.PI) / 180)) / GRAVITY,
        12,
      );
      expect(positionAt(launch, landing).y).toBeCloseTo(0, 9);
      expect(positionAt(launch, landing).x).toBeCloseTo(rangeOf(launch), 9);
      expect(positionAt(launch, landing / 2).y).toBeCloseTo(peakOf(launch), 9);
    }
  });

  it("stays above the launch height for the whole flight", () => {
    for (const launch of MANY) {
      for (const share of shares.slice(1, -1)) {
        expect(positionAt(launch, share * flightTime(launch)).y).toBeGreaterThan(0);
      }
    }
  });

  it("has velocity equal to the slope of position", () => {
    const h = 1e-6;
    for (const launch of MANY) {
      for (const share of [0.1, 0.5, 0.9]) {
        const at = share * flightTime(launch);
        const before = positionAt(launch, at - h);
        const after = positionAt(launch, at + h);
        const [vx, vy] = velocityAt(launch, at);
        expect((after.x - before.x) / (2 * h)).toBeCloseTo(vx, 5);
        expect((after.y - before.y) / (2 * h)).toBeCloseTo(vy, 5);
      }
    }
  });

  it("sends 30 and 60 degrees at one speed to the same landing place", () => {
    expect(rangeOf({ speed: 10, angle: 30, mass: 1 })).toBeCloseTo(
      rangeOf({ speed: 10, angle: 60, mass: 2 }),
      9,
    );
  });
});

suite("energy", () => {
  it("is all motion energy at the moment of leaving", () => {
    for (const launch of MANY) {
      expect(motionEnergy(launch, 0)).toBeCloseTo(totalEnergy(launch), 9);
      expect(heightEnergy(launch, 0)).toBe(0);
    }
  });

  it("is conserved: K + U equals the launch total at every moment of every flight", () => {
    for (const launch of MANY) {
      const total = totalEnergy(launch);
      for (const share of shares) {
        const at = share * flightTime(launch);
        const sum = motionEnergy(launch, at) + heightEnergy(launch, at);
        expect(Math.abs(sum - total)).toBeLessThan(1e-9 * Math.max(1, total));
      }
    }
  });

  it("is conserved to 1e-9 joules for the bench's own launches", () => {
    for (const launch of LAUNCHES) {
      for (const share of shares) {
        const at = share * flightTime(launch);
        expect(
          Math.abs(motionEnergy(launch, at) + heightEnergy(launch, at) - totalEnergy(launch)),
        ).toBeLessThan(1e-9);
      }
    }
  });

  it("has the least motion energy at the top, where only the forward speed is left", () => {
    for (const launch of MANY) {
      const forward = launch.speed * Math.cos((launch.angle * Math.PI) / 180);
      expect(motionEnergy(launch, flightTime(launch) / 2)).toBeCloseTo(
        (launch.mass * forward * forward) / 2,
        9,
      );
    }
  });

  it("scales with mass at every moment", () => {
    const light = { speed: 8, angle: 50, mass: 1 };
    const heavy = { ...light, mass: 3 };
    for (const share of shares) {
      const at = share * flightTime(light);
      expect(motionEnergy(heavy, at)).toBeCloseTo(3 * motionEnergy(light, at), 9);
      expect(heightEnergy(heavy, at)).toBeCloseTo(3 * heightEnergy(light, at), 9);
    }
  });

  it("gives the bench totals of 100, 81 and 50 joules", () => {
    expect(LAUNCHES.map(totalEnergy)).toEqual([100, 81, 50]);
    expect(CAPACITY).toBe(100);
  });
});

suite("the spring's push", () => {
  it("starts from rest one stroke behind the launch point", () => {
    for (const launch of MANY) {
      const cocked = -pushTime(launch);
      expect(behindAt(launch, cocked)).toBeCloseTo(STROKE, 12);
      expect(motionEnergy(launch, cocked)).toBeCloseTo(0, 12);
      expect(Math.hypot(positionAt(launch, cocked).x, positionAt(launch, cocked).y)).toBeCloseTo(
        STROKE,
        12,
      );
    }
  });

  it("hands over smoothly: no jump in place or speed at the moment of leaving", () => {
    for (const launch of MANY) {
      const just = -1e-9;
      expect(behindAt(launch, just)).toBeCloseTo(0, 6);
      expect(motionEnergy(launch, just) / totalEnergy(launch)).toBeCloseTo(1, 6);
    }
  });

  it("only ever adds motion energy", () => {
    for (const launch of LAUNCHES) {
      let last = -1;
      for (const share of shares) {
        const energy = motionEnergy(launch, -pushTime(launch) * (1 - share));
        expect(energy).toBeGreaterThanOrEqual(last);
        last = energy;
      }
    }
  });

  it("clamps moments to the stretch from the cocked spring to the landing", () => {
    const launch = launchOf(0);
    expect(clampMoment(launch, -9)).toBe(-pushTime(launch));
    expect(clampMoment(launch, 99)).toBe(flightTime(launch));
    expect(clampMoment(launch, 0.3)).toBe(0.3);
  });
});

suite("the gauge", () => {
  it("has two bands that always add up to the ring during the flight", () => {
    for (const launch of LAUNCHES) {
      for (const share of shares) {
        const { motion, height, ring } = bandsAt(launch, share * flightTime(launch));
        expect(motion + height).toBeCloseTo(ring, 12);
        expect(motion).toBeGreaterThan(0);
        expect(height).toBeGreaterThanOrEqual(-1e-12);
      }
    }
  });

  it("fills the whole column for the fullest launch and less for the others", () => {
    expect(LAUNCHES.map((launch) => bandsAt(launch, 0).ring)).toEqual([1, 0.81, 0.5]);
  });

  it("shows the height band in step with m g y", () => {
    for (const launch of LAUNCHES) {
      for (const share of shares) {
        const at = share * flightTime(launch);
        expect(bandsAt(launch, at).height * CAPACITY).toBeCloseTo(heightEnergy(launch, at), 9);
      }
    }
  });

  it("is still filling while the spring pushes, and empty once the ball has landed", () => {
    const launch = launchOf(0);
    const cocked = bandsAt(launch, -pushTime(launch));
    expect(cocked.motion).toBeCloseTo(0, 12);
    expect(cocked.height).toBe(0);
    const half = bandsAt(launch, -pushTime(launch) / 2);
    expect(half.motion).toBeGreaterThan(0);
    expect(half.motion).toBeLessThan(half.ring);
    expect(bandsAt(launch, flightTime(launch), true)).toEqual({ motion: 0, height: 0, ring: 1 });
  });
});

suite("readout and description", () => {
  it("prints whole joules that add up to the total", () => {
    for (const launch of MANY) {
      for (const share of shares) {
        const at = share * flightTime(launch);
        const { motion, height, total } = readingAt(launch, at);
        expect(motion + height).toBe(total);
        expect(total).toBe(Math.round(totalEnergy(launch)));
        expect(Math.abs(motion - motionEnergy(launch, at))).toBeLessThanOrEqual(1);
        expect(Math.abs(height - heightEnergy(launch, at))).toBeLessThanOrEqual(1);
        expect(height).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("formats the card's line", () => {
    const launch = launchOf(0);
    expect(readoutOf(launch, 0)).toBe("motion 100 J - height 0 J - total 100 J");
    expect(readoutOf(launch, flightTime(launch) / 2)).toBe(
      "motion 25 J - height 75 J - total 100 J",
    );
    expect(readoutOf(launch, -pushTime(launch))).toBe("motion 0 J - height 0 J - total 0 J");
    expect(readoutOf(launch, flightTime(launch), true)).toBe("motion 0 J - height 0 J - total 0 J");
  });

  it("describes each state in words without long dashes", () => {
    const launch = launchOf(2);
    const texts = [
      describe(launch, -pushTime(launch)),
      describe(launch, 0),
      describe(launch, flightTime(launch) / 2),
      describe(launch, flightTime(launch), true),
      readoutOf(launch, 0.2),
      launchLabel(launch),
    ];
    for (const text of texts) expect(text).not.toMatch(LONG_DASH);
    expect(texts[0]).toContain("spring is still pushing");
    expect(texts[2]).toContain("50 joules in all");
    expect(texts[3]).toContain("landed");
    expect(launchLabel(launch)).toBe("10 m/s at 30 degrees, 1 kg");
  });
});

suite("flash marks", () => {
  it("are evenly spaced in time from leaving to landing", () => {
    const launch = launchOf(1);
    expect(flashMoment(launch, 0)).toBe(0);
    expect(flashMoment(launch, FLASHES)).toBeCloseTo(flightTime(launch), 12);
    const waits = Array.from(
      { length: FLASHES },
      (_, index) => flashMoment(launch, index + 1) - flashMoment(launch, index),
    );
    for (const wait of waits) expect(wait).toBeCloseTo(flightTime(launch) / FLASHES, 12);
  });

  it("count up as the ball passes them", () => {
    const launch = launchOf(0);
    expect(flashesPassed(launch, -0.01)).toBe(0);
    expect(flashesPassed(launch, 0)).toBe(1);
    expect(flashesPassed(launch, flashMoment(launch, 5))).toBe(6);
    expect(flashesPassed(launch, flashMoment(launch, 5) - 1e-3)).toBe(5);
    expect(flashesPassed(launch, flightTime(launch))).toBe(FLASHES + 1);
  });

  it("are what the arrow keys step between", () => {
    const launch = launchOf(0);
    expect(stepMoment(launch, 0, 1)).toBeCloseTo(flashMoment(launch, 1), 12);
    expect(stepMoment(launch, flashMoment(launch, 3), 1)).toBeCloseTo(flashMoment(launch, 4), 12);
    expect(stepMoment(launch, flashMoment(launch, 3) + 0.01, -1)).toBeCloseTo(
      flashMoment(launch, 3),
      12,
    );
    expect(stepMoment(launch, flashMoment(launch, 3), -1)).toBeCloseTo(flashMoment(launch, 2), 12);
    expect(stepMoment(launch, 0, -1)).toBe(0);
    expect(stepMoment(launch, flightTime(launch), 1)).toBeCloseTo(flightTime(launch), 12);
    expect(stepMoment(launch, -0.05, 1)).toBeCloseTo(flashMoment(launch, 1), 12);
  });
});

suite("idle loop", () => {
  it("runs every launch in turn: wait, fly, rest, re-aim", () => {
    LAUNCHES.forEach((launch, index) => {
      const start = tourStart(index);
      expect(tourAt(start + 0.01)).toMatchObject({
        phase: "hold",
        launch: index,
        aim: index,
        present: true,
        landed: false,
        moment: -pushTime(launch),
      });
      expect(tourAt(tourFireAt(index) + pushTime(launch) * SLOW + 0.5).phase).toBe("fly");
      expect(tourAt(tourAwayAt(index) - 0.01)).toMatchObject({
        phase: "rest",
        landed: true,
        present: true,
        moment: flightTime(launch),
      });
      expect(tourAt(tourAwayAt(index) + 0.01)).toMatchObject({
        phase: "away",
        launch: index,
        aim: (index + 1) % LAUNCHES.length,
        present: false,
      });
    });
  });

  it("plays the flight in slow motion, with the ball leaving at moment zero", () => {
    LAUNCHES.forEach((launch, index) => {
      const leaving = tourFireAt(index) + pushTime(launch) * SLOW;
      expect(tourAt(leaving).moment).toBeCloseTo(0, 9);
      expect(tourAt(leaving + 1).moment).toBeCloseTo(1 / SLOW, 9);
      expect(tourAt(leaving + flightTime(launch) * SLOW - 1e-6).phase).toBe("fly");
    });
  });

  it("never steps the ball backwards or past the landing while it flies", () => {
    let last = tourAt(0);
    for (let seconds = 0.01; seconds < TOUR_SECONDS; seconds += 0.01) {
      const frame = tourAt(seconds);
      const launch = launchOf(frame.launch);
      expect(frame.moment).toBeGreaterThanOrEqual(-pushTime(launch) - 1e-12);
      expect(frame.moment).toBeLessThanOrEqual(flightTime(launch) + 1e-12);
      if (frame.launch === last.launch) {
        expect(frame.moment).toBeGreaterThanOrEqual(last.moment - 1e-12);
      }
      expect(frame.left).toBeGreaterThan(0);
      last = frame;
    }
  });

  it("counts down each phase", () => {
    expect(tourAt(0).left).toBeCloseTo(TOUR.hold, 12);
    expect(tourAt(tourAwayAt(0)).left).toBeCloseTo(TOUR.away, 9);
    expect(tourAt(tourAwayAt(1) - 0.25).left).toBeCloseTo(0.25, 9);
  });

  it("loops", () => {
    expect(tourAt(TOUR_SECONDS + 0.3)).toEqual(tourAt(0.3));
    expect(tourAt(-0.2).phase).toBe("away");
    expect(tourStart(LAUNCHES.length)).toBe(0);
    expect(launchOf(-1)).toBe(LAUNCHES[LAUNCHES.length - 1]);
  });
});
