/**
 * "Slingshot": pull the ball back, let go, and fly it through a hoop.
 * Pure rules for the game: the pull, the launch it makes, the hoop test, the energy
 * the hoop's height costs, the fixed round table and the scoring.
 * No rendering, no randomness, no clocks.
 */
import { degToRad, energyOf, flightTime, stateAt, type Energy, type Launch } from "./projectile-model";

/** The ball's mass in kg. With 1 kg, energies read directly as v^2 / 2 and g h. */
export const MASS = 1;
/** Launch speed of a full pull, in m/s. */
export const MAX_SPEED = 30;
/** Length of a full pull, in world units on the stage. */
export const PULL_MAX = 3;
/** Pulls weaker than this share of a full pull do not launch. */
export const MIN_STRENGTH = 0.08;
export const ANGLE_RANGE = { min: 0, max: 90 } as const;
/** Points for a hit on the first, second and third shot. */
export const SHOT_SCORES = [100, 70, 40] as const;
export const MAX_SHOTS = SHOT_SCORES.length;
/** Share of the flight shown as a dotted preview while aiming. */
export const PREVIEW_SHARE = 0.15;
/** Seconds a typical winning flight takes on screen. */
const TARGET_FLIGHT_SECONDS = 2.4;

/** How far the ball is pulled back: a share of the full pull, and the launch angle above the horizontal. */
export interface Pull {
  /** 0 (at rest) to 1 (full pull). */
  readonly strength: number;
  readonly angleDeg: number;
}

export interface Hoop {
  /** Distance of the hoop from the launcher, in metres. */
  readonly x: number;
  /** Height of the hoop's centre above the launcher, in metres. */
  readonly y: number;
  /** The ball's centre must pass within this many metres of the hoop's centre. */
  readonly radius: number;
}

export interface SlingRound {
  readonly place: string;
  /** Gravitational acceleration in m/s^2. */
  readonly gravity: number;
  readonly hoop: Hoop;
  /** Metres of ground shown to the right of the launcher. The ball is out of play beyond it. */
  readonly span: number;
  /** One short line about what is special in this round. */
  readonly note: string;
  /** A pull that is known to fly through the hoop. */
  readonly solution: Pull;
}

const EARTH = 9.81;
const MOON = 1.6;
const JUPITER = 24.8;

const FIRST_ROUND: SlingRound = {
  place: "Earth",
  gravity: EARTH,
  hoop: { x: 12, y: 3, radius: 1.8 },
  span: 26,
  note: "A low hoop close by. A gentle pull is enough.",
  solution: { strength: 0.42, angleDeg: 45 },
};

export const SLING_ROUNDS: readonly SlingRound[] = [
  FIRST_ROUND,
  {
    place: "Earth",
    gravity: EARTH,
    hoop: { x: 10, y: 10, radius: 1.6 },
    span: 24,
    note: "A high hoop. Height costs energy: pull harder and aim steeper.",
    solution: { strength: 0.52, angleDeg: 65 },
  },
  {
    place: "Earth",
    gravity: EARTH,
    hoop: { x: 40, y: 5, radius: 3 },
    span: 48,
    note: "A far hoop. Its height is cheap, but the ball needs motion left over to get there.",
    solution: { strength: 0.71, angleDeg: 45 },
  },
  {
    place: "The Moon",
    gravity: MOON,
    hoop: { x: 150, y: 30, radius: 12 },
    span: 190,
    note: "Weak gravity: each metre of height costs six times less, so the same pull goes much further.",
    solution: { strength: 0.58, angleDeg: 45 },
  },
  {
    place: "Jupiter",
    gravity: JUPITER,
    hoop: { x: 10, y: 10, radius: 1.6 },
    span: 24,
    note: "The same hoop as round 2, but each metre of height costs two and a half times more energy.",
    solution: { strength: 0.82, angleDeg: 65 },
  },
];

/** The round with a 1-based number, falling back to the first round. */
export function roundAt(number: number): SlingRound {
  return SLING_ROUNDS[number - 1] ?? FIRST_ROUND;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * The pull made by dragging the ball `(dx, dy)` world units away from its rest place.
 * The ball flies the opposite way; the pull length sets the speed and is clamped to a full pull.
 * Only launches up and to the right are allowed, so the angle stays between 0 and 90 degrees.
 */
export function pullFromVector(dx: number, dy: number): Pull {
  const strength = clamp(Math.hypot(dx, dy) / PULL_MAX, 0, 1);
  const forward = Math.max(0, -dx);
  const up = Math.max(0, -dy);
  const angleDeg = forward === 0 && up === 0 ? 45 : (Math.atan2(up, forward) * 180) / Math.PI;
  return { strength, angleDeg: clamp(angleDeg, ANGLE_RANGE.min, ANGLE_RANGE.max) };
}

/** Where the pulled ball sits relative to its rest place, in world units. */
export function pullOffset(pull: Pull): { readonly x: number; readonly y: number } {
  const length = clamp(pull.strength, 0, 1) * PULL_MAX;
  const angle = degToRad(pull.angleDeg);
  return { x: -length * Math.cos(angle), y: -length * Math.sin(angle) };
}

export function speedOf(pull: Pull): number {
  return clamp(pull.strength, 0, 1) * MAX_SPEED;
}

export function launchFor(round: SlingRound, pull: Pull): Launch {
  return { speed: speedOf(pull), angle: degToRad(pull.angleDeg), mass: MASS, gravity: round.gravity };
}

/** Motion energy at launch, m v^2 / 2, in joules. */
export function launchEnergy(pull: Pull): number {
  const speed = speedOf(pull);
  return (MASS * speed * speed) / 2;
}

/** The least energy that can lift the ball to a height: m g h. Below it no angle gets there. */
export function minEnergyForHeight(gravity: number, height: number): number {
  return MASS * gravity * height;
}

export function hoopEnergy(round: SlingRound): number {
  return minEnergyForHeight(round.gravity, round.hoop.y);
}

export function canReachHoopHeight(round: SlingRound, pull: Pull): boolean {
  return launchEnergy(pull) >= hoopEnergy(round);
}

/** Position of the ball `t` seconds after launch, in metres from the launcher. */
export function positionAt(launch: Launch, t: number): { readonly x: number; readonly y: number } {
  const { x, y } = stateAt(launch, t);
  return { x, y };
}

export type CrossingKind = "hit" | "high" | "low" | "short";

export interface Crossing {
  readonly kind: CrossingKind;
  /** Seconds after launch at which the ball is level with the hoop's post. Undefined when it lands first. */
  readonly t: number | undefined;
  /** Height of the ball there, in metres. */
  readonly y: number | undefined;
}

/**
 * Where the ball is when it crosses the hoop's vertical line. A hit needs the ball's
 * centre within the hoop's radius of the hoop's centre. "short" means it came down first.
 */
export function hoopCrossing(round: SlingRound, launch: Launch): Crossing {
  const vx = launch.speed * Math.cos(launch.angle);
  if (vx <= 1e-9) return { kind: "short", t: undefined, y: undefined };
  const t = round.hoop.x / vx;
  if (t > flightTime(launch)) return { kind: "short", t: undefined, y: undefined };
  const { y } = stateAt(launch, t);
  const offset = y - round.hoop.y;
  const kind: CrossingKind = Math.abs(offset) <= round.hoop.radius ? "hit" : offset > 0 ? "high" : "low";
  return { kind, t, y };
}

export function passesThroughHoop(round: SlingRound, pull: Pull): boolean {
  return hoopCrossing(round, launchFor(round, pull)).kind === "hit";
}

/** Energy of the ball at the moment it crosses the hoop's line, or undefined when it never does. */
export function energyAtCrossing(round: SlingRound, launch: Launch): Energy | undefined {
  const { t } = hoopCrossing(round, launch);
  return t === undefined ? undefined : energyOf(launch, stateAt(launch, t));
}

/** Seconds until the shot is over: the ball is back on the ground or has left the field. */
export function flightEnd(round: SlingRound, launch: Launch): number {
  const landing = flightTime(launch);
  const vx = launch.speed * Math.cos(launch.angle);
  return vx > 1e-9 ? Math.min(landing, round.span / vx) : landing;
}

/** Flight seconds shown per real second, so a winning flight takes a couple of seconds on any world. */
export function playbackRate(round: SlingRound): number {
  return Math.max(1, flightTime(launchFor(round, round.solution)) / TARGET_FLIGHT_SECONDS);
}

/** Points for a hit on the shot with this 0-based index. */
export function scoreForShot(index: number): number {
  return SHOT_SCORES[index] ?? 0;
}

export function joules(value: number): string {
  return `${Math.round(value)} J`;
}

function metres(value: number): string {
  return `${value.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
}

/** One line telling the player how a missed shot missed, so the next one can be adjusted. */
export function missLine(round: SlingRound, pull: Pull): string {
  const crossing = hoopCrossing(round, launchFor(round, pull));
  if (!canReachHoopHeight(round, pull)) {
    return `Missed. ${joules(launchEnergy(pull))} cannot lift the ball to the hoop: its height alone costs ${joules(hoopEnergy(round))}.`;
  }
  if (crossing.y === undefined) return "Missed. The ball came down before it reached the hoop.";
  const gap = metres(Math.abs(crossing.y - round.hoop.y));
  return crossing.kind === "high" ? `Missed. The ball passed ${gap} above the hoop's centre.` : `Missed. The ball passed ${gap} below the hoop's centre.`;
}

/** One line after the round that ties the result to energy. */
export function roundLine(round: SlingRound, pull: Pull, hit: boolean): string {
  const launched = joules(launchEnergy(pull));
  const needed = joules(hoopEnergy(round));
  if (hit) {
    return `You launched with ${launched}; the hoop's height needed at least ${needed}, and the rest stayed as motion.`;
  }
  if (!canReachHoopHeight(round, pull)) {
    return `Your last launch had ${launched}, but the hoop's height alone costs ${needed}, so no angle could have reached it.`;
  }
  return `Your last launch had ${launched}, more than the ${needed} the hoop's height costs. The energy was there; the aim was off.`;
}

export const FINAL_LINE = "Five rounds are five examples. That the total never changes for any launch is what the Lean proof settles.";
