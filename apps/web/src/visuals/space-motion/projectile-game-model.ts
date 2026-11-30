/**
 * "Reach the ledge": the player picks one launch speed so the ball's arc tops out
 * exactly at a ledge. Pure: no rendering, no randomness, no clocks.
 */
import { apexHeight, degToRad, type Launch } from "./projectile-model";

export interface LedgeRound {
  /** Where the round takes place, shown to the player. */
  readonly place: string;
  /** Fixed launch angle above the horizontal, in degrees. */
  readonly angleDeg: number;
  /** Gravitational acceleration in m/s^2. */
  readonly gravity: number;
  /** Height of the ledge above the ground, in metres. */
  readonly ledgeHeight: number;
}

/** Mass of the ball in every round, in kg. */
export const BALL_MASS = 1;

export const SPEED_RANGE = { min: 1, max: 40, step: 0.1 } as const;

/** The fixed round list: straight up first, then tilted launches, then other gravities. */
export const LEDGE_ROUNDS: readonly [LedgeRound, ...LedgeRound[]] = [
  { place: "Earth", angleDeg: 90, gravity: 9.8, ledgeHeight: 20 },
  { place: "Earth", angleDeg: 60, gravity: 9.8, ledgeHeight: 12 },
  { place: "Earth", angleDeg: 45, gravity: 9.8, ledgeHeight: 18 },
  { place: "Moon", angleDeg: 60, gravity: 1.6, ledgeHeight: 50 },
  { place: "Jupiter", angleDeg: 45, gravity: 24.8, ledgeHeight: 8 },
];

/** A peak within this fraction of the ledge height counts as a hit. */
export const HIT_TOLERANCE = 0.02;
/** The score falls to zero when the peak misses by this fraction of the ledge height. */
export const SCORE_TOLERANCE = 0.25;

export type Verdict = "low" | "high" | "hit";

export const FEEDBACK: Readonly<Record<Verdict, string>> = {
  low: "The ball ran out of motion energy below the ledge.",
  high: "The ball still had spare motion energy at the ledge height.",
  hit: "Exactly enough: all the spare motion energy became height.",
};

export function launchFor(round: LedgeRound, speed: number): Launch {
  return { speed, angle: degToRad(round.angleDeg), mass: BALL_MASS, gravity: round.gravity };
}

/** The speed whose arc tops out exactly at the ledge: v = sqrt(2 g h) / sin(theta). */
export function requiredSpeed(round: LedgeRound): number {
  return Math.sqrt(2 * round.gravity * round.ledgeHeight) / Math.sin(degToRad(round.angleDeg));
}

/** Greatest height reached at a speed: (v sin(theta))^2 / (2 g). */
export function peakHeight(round: LedgeRound, speed: number): number {
  return apexHeight(launchFor(round, speed));
}

/** Motion energy at launch, m v^2 / 2. */
export function launchEnergy(speed: number): number {
  return (BALL_MASS * speed * speed) / 2;
}

/** Height energy the ball has at the ledge, m g h. */
export function ledgeEnergy(round: LedgeRound): number {
  return BALL_MASS * round.gravity * round.ledgeHeight;
}

/** Motion energy left at the top of the arc, from the sideways speed: m (v cos(theta))^2 / 2. */
export function sidewaysEnergy(round: LedgeRound, speed: number): number {
  const vx = speed * Math.cos(degToRad(round.angleDeg));
  return (BALL_MASS * vx * vx) / 2;
}

/** Energy the launch must supply to top out at the ledge with this sideways speed. */
export function targetEnergy(round: LedgeRound, speed: number): number {
  return ledgeEnergy(round) + sidewaysEnergy(round, speed);
}

/** Horizontal distance from the launcher to the top of the arc. */
export function peakDistance(round: LedgeRound, speed: number): number {
  const angle = degToRad(round.angleDeg);
  return (speed * speed * Math.sin(angle) * Math.cos(angle)) / round.gravity;
}

export function verdictFor(peak: number, ledgeHeight: number): Verdict {
  if (Math.abs(peak - ledgeHeight) <= HIT_TOLERANCE * ledgeHeight) return "hit";
  return peak < ledgeHeight ? "low" : "high";
}
