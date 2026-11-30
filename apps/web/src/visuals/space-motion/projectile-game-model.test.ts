import { describe, expect, it } from "vitest";
import {
  FEEDBACK,
  launchEnergy,
  launchFor,
  LEDGE_ROUNDS,
  ledgeEnergy,
  peakDistance,
  peakHeight,
  requiredSpeed,
  sidewaysEnergy,
  SPEED_RANGE,
  targetEnergy,
  verdictFor,
} from "./projectile-game-model";
import { energyAt, flightTime, stateAt } from "./projectile-model";

describe("reach the ledge", () => {
  it("has five rounds, starting straight up on Earth", () => {
    expect(LEDGE_ROUNDS).toHaveLength(5);
    expect(LEDGE_ROUNDS[0]).toMatchObject({ angleDeg: 90, gravity: 9.8 });
    expect(new Set(LEDGE_ROUNDS.map((round) => round.gravity))).toEqual(new Set([9.8, 1.6, 24.8]));
  });

  it("gives the required speed as sqrt(2 g h) / sin(theta)", () => {
    expect(requiredSpeed({ place: "Earth", angleDeg: 90, gravity: 9.8, ledgeHeight: 20 })).toBeCloseTo(Math.sqrt(392), 12);
    expect(requiredSpeed({ place: "Earth", angleDeg: 30, gravity: 10, ledgeHeight: 5 })).toBeCloseTo(20, 9);
  });

  it("gives the peak height as (v sin(theta))^2 / (2 g)", () => {
    expect(peakHeight({ place: "Earth", angleDeg: 90, gravity: 10, ledgeHeight: 1 }, 20)).toBeCloseTo(20, 12);
    expect(peakHeight({ place: "Earth", angleDeg: 30, gravity: 10, ledgeHeight: 1 }, 20)).toBeCloseTo(5, 9);
  });

  it.each(LEDGE_ROUNDS)("round on $place at $angleDeg degrees is winnable and exact", (round) => {
    const speed = requiredSpeed(round);
    expect(speed).toBeGreaterThan(SPEED_RANGE.min);
    expect(speed).toBeLessThan(SPEED_RANGE.max);
    expect(Math.abs(peakHeight(round, speed) - round.ledgeHeight)).toBeLessThan(1e-9);
    // Energy bookkeeping: launch motion energy = ledge height energy + sideways motion energy.
    expect(Math.abs(launchEnergy(speed) - targetEnergy(round, speed))).toBeLessThan(1e-9);
  });

  it.each(LEDGE_ROUNDS)("energy at launch equals energy at the peak on $place at $angleDeg degrees", (round) => {
    for (const speed of [3, requiredSpeed(round), 37.5]) {
      const launch = launchFor(round, speed);
      const top = flightTime(launch) / 2;
      const atTop = energyAt(launch, top);
      expect(Math.abs(atTop.total - energyAt(launch, 0).total)).toBeLessThan(1e-9 * Math.max(1, atTop.total));
      expect(energyAt(launch, 0).kinetic).toBeCloseTo(launchEnergy(speed), 9);
      expect(atTop.kinetic).toBeCloseTo(sidewaysEnergy(round, speed), 9);
      expect(stateAt(launch, top).y).toBeCloseTo(peakHeight(round, speed), 9);
      expect(stateAt(launch, top).x).toBeCloseTo(peakDistance(round, speed), 9);
    }
  });

  it("a nearest slider step scores a hit in every round", () => {
    for (const round of LEDGE_ROUNDS) {
      const stepped = Math.round(requiredSpeed(round) / SPEED_RANGE.step) * SPEED_RANGE.step;
      expect(verdictFor(peakHeight(round, stepped), round.ledgeHeight)).toBe("hit");
    }
  });

  it("judges low, high and hit", () => {
    expect(verdictFor(9, 10)).toBe("low");
    expect(verdictFor(11, 10)).toBe("high");
    expect(verdictFor(10.2, 10)).toBe("hit");
    expect(verdictFor(9.8, 10)).toBe("hit");
    expect(FEEDBACK.hit).toContain("Exactly enough");
    expect(ledgeEnergy({ place: "Earth", angleDeg: 90, gravity: 10, ledgeHeight: 3 })).toBe(30);
  });
});
