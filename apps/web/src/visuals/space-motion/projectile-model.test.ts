import { describe, expect, it } from "vitest";
import {
  apexHeight,
  degToRad,
  energyAt,
  flightRange,
  flightTime,
  sameTotal,
  sampleAtFraction,
  sampleOfSeries,
  simulateDrag,
  stateAt,
  type Launch,
} from "./projectile-model";

const LAUNCHES: readonly Launch[] = [
  { speed: 20, angle: degToRad(55), mass: 1, gravity: 9.8 },
  { speed: 5, angle: degToRad(5), mass: 0.5, gravity: 1.6 },
  { speed: 40, angle: degToRad(85), mass: 10, gravity: 24.8 },
  { speed: 12.5, angle: degToRad(45), mass: 3, gravity: 3.7 },
];

const FRACTIONS = [0, 0.1, 0.25, 0.5, 0.77, 1];

describe("projectile closed form", () => {
  it("keeps the total energy equal to the launch total at every moment", () => {
    for (const launch of LAUNCHES) {
      const start = energyAt(launch, 0).total;
      const T = flightTime(launch);
      for (const fraction of FRACTIONS) {
        const total = energyAt(launch, fraction * T).total;
        expect(Math.abs(total - start)).toBeLessThanOrEqual(1e-9 * start);
        expect(sameTotal(total, start)).toBe(true);
      }
    }
  });

  it("starts with pure motion energy m v^2 / 2", () => {
    const launch = LAUNCHES[0] as Launch;
    const energy = energyAt(launch, 0);
    expect(energy.potential).toBe(0);
    expect(energy.kinetic).toBeCloseTo(200, 9);
  });

  it("lands at height zero at the flight time", () => {
    for (const launch of LAUNCHES) {
      const landing = stateAt(launch, flightTime(launch));
      expect(Math.abs(landing.y)).toBeLessThan(1e-9);
      expect(landing.x).toBeCloseTo(flightRange(launch), 9);
    }
  });

  it("reaches the apex at half the flight time with no vertical speed", () => {
    for (const launch of LAUNCHES) {
      const top = sampleAtFraction(launch, 0.5);
      expect(top.vy).toBeCloseTo(0, 9);
      expect(top.y).toBeCloseTo(apexHeight(launch), 9);
    }
  });
});

describe("projectile with linear drag", () => {
  it("loses total energy over the flight", () => {
    for (const launch of LAUNCHES) {
      const samples = simulateDrag(launch, { k: 0.2 });
      const first = samples[0];
      const last = samples[samples.length - 1];
      expect(first).toBeDefined();
      expect(last).toBeDefined();
      if (!first || !last) continue;
      expect(last.total).toBeLessThan(first.total);
      expect(last.y).toBeCloseTo(0, 9);
    }
  });

  it("never gains energy from one sample to the next", () => {
    const samples = simulateDrag(LAUNCHES[0] as Launch, { k: 0.2 });
    for (let i = 1; i < samples.length; i++) {
      const previous = samples[i - 1];
      const current = samples[i];
      if (!previous || !current) continue;
      expect(current.total).toBeLessThanOrEqual(previous.total + 1e-9);
    }
  });

  it("is deterministic and conserves energy when the drag is zero", () => {
    const launch = LAUNCHES[0] as Launch;
    expect(simulateDrag(launch, { k: 0.2 })).toEqual(simulateDrag(launch, { k: 0.2 }));
    const free = simulateDrag(launch, { k: 0 });
    const start = free[0]?.total ?? 0;
    for (const sample of free) expect(Math.abs(sample.total - start)).toBeLessThan(1e-9 * start);
  });

  it("interpolates a sampled flight by fraction", () => {
    const samples = simulateDrag(LAUNCHES[0] as Launch, { k: 0.2 });
    expect(sampleOfSeries(samples, 0)).toEqual(samples[0]);
    expect(sampleOfSeries(samples, 1)).toEqual(samples[samples.length - 1]);
    expect(sampleOfSeries(samples, 0.5).y).toBeGreaterThan(0);
  });
});
