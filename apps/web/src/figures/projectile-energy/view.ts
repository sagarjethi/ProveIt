import { boxCorners, fitProjection, iso, type Flat, type Plan, type Point3 } from "../iso/iso-kit";
import {
  CAPACITY,
  HEAVIEST,
  STROKE,
  aimOf,
  behindAt,
  clampMoment,
  flightTime,
  positionAt,
  type Launch,
} from "./model";

/** World layout of the launcher bench. Units are about 1 px of the real thing: x and y on the floor, z up. */

export const WIDTH = 640;
export const HEIGHT = 392;
export const AZIMUTH = 64;

/** World units for one metre of the model. */
export const METRE = 17;

/** Radius of the heaviest ball; lighter balls of the same steel are smaller. */
export const BALL_R = 5.5;
export const ballRadius = (mass: number) => BALL_R * Math.cbrt(mass / HEAVIEST);
export const SMALLEST_R = ballRadius(1);

/** The centre of the ball at the moment it leaves the launcher. Heights are counted from here. */
export const LAUNCH: Point3 = [0, 0, 42];

/** The top of the sand: a full-size ball landing at the launch height just touches it. */
export const SAND_Z = LAUNCH[2] - BALL_R;

export const BASE: Plan = { x: -54, y: -18, w: 290, d: 54, r: 8 };
export const BASE_H = 7;
export const FOOT_H = 5;

/** The backboard stands along the bench just behind the flight; its front face carries the grid. */
export const BOARD = {
  from: -2 * METRE - 6,
  to: 10 * METRE + 6,
  back: -11.5,
  front: -8.5,
  top: 116,
};
/** The printed grid: one square per metre, starting at the launch height. */
export const GRID = { from: -2 * METRE, to: 10 * METRE, squares: 4 };

export const TRAY: Plan = { x: 127, y: -7, w: 42, d: 16, r: 2 };
export const TRAY_RIM = SAND_Z + 2.5;

/** The launcher: a quadrant plate on the board and a barrel that swings on an arm about the launch point. */
export const PLATE = { radius: 34, back: BOARD.front, front: BOARD.front + 1.5 };
export const BARREL = {
  radius: 4.8,
  cap: -41.5,
  breech: -40,
  muzzle: -25,
  gland: -22.5,
  rod: 1.2,
  spring: 2.4,
  pad: 3.6,
  padThick: 1.5,
};
/** World units of plunger travel. */
export const TRAVEL = STROKE * METRE;

/** The energy gauge: a glass column on a socket, in front of a scale plate. */
export const GAUGE = {
  x: 206,
  y: 4,
  glass: 7.2,
  bore: 6.2,
  /** Height of the bottom of the column. */
  floor: 10,
  /** World units of column for the fullest launch. */
  full: 70,
  top: 89,
  collar: 2.4,
};
/** World units of column per joule. */
export const PER_JOULE = GAUGE.full / CAPACITY;

export const P = fitProjection(
  [
    ...boxCorners(BASE, -BASE_H - FOOT_H, 0),
    [BOARD.from, BOARD.back, BOARD.top],
    [BOARD.to, BOARD.back, BOARD.top],
    [GAUGE.x, GAUGE.y, GAUGE.top + 8],
  ],
  WIDTH,
  HEIGHT,
  { pad: 12, azimuth: AZIMUTH },
);

export const at = (point: Point3): Flat => iso(point, P);

const minus = (a: Flat, b: Flat): Flat => [a[0] - b[0], a[1] - b[1]];
const HOME = at(LAUNCH);
/** Screen vectors of one world unit along the bench and one straight up. */
export const SCREEN_ALONG = minus(at([LAUNCH[0] + 1, LAUNCH[1], LAUNCH[2]]), HOME);
export const SCREEN_UP = minus(at([LAUNCH[0], LAUNCH[1], LAUNCH[2] + 1]), HOME);

const fine = (value: number) => Math.round(value * 100) / 100;

export const translate = ([x, y]: Flat) => `translate(${fine(x)} ${fine(y)})`;

/** A step in the plane of the flight, in world units, as a screen step. */
export const flightStep = (along: number, up: number): Flat => [
  SCREEN_ALONG[0] * along + SCREEN_UP[0] * up,
  SCREEN_ALONG[1] * along + SCREEN_UP[1] * up,
];

/**
 * Where the ball's centre is, in world units from the launch point. Before it leaves, the
 * ball rides the plunger along the barrel, wherever the barrel points right now (`aim`,
 * in degrees), so it stays on the pad while the launcher is still swinging round.
 */
export function ballOffset(launch: Launch, moment: number, aim = launch.angle): [number, number] {
  const when = clampMoment(launch, moment);
  if (when < 0) {
    const [along, up] = aimOf(aim);
    const behind = behindAt(launch, when) * METRE;
    return [-behind * along, -behind * up];
  }
  const { x, y } = positionAt(launch, when);
  return [x * METRE, y * METRE];
}

/** Moves and sizes the ball's group, which is built full size at the launch point. */
export function ballTransform([along, up]: [number, number], radius: number) {
  const [dx, dy] = flightStep(along, up);
  const scale = radius / BALL_R;
  if (Math.abs(scale - 1) < 1e-6) return translate([dx, dy]);
  return `translate(${fine(HOME[0] + dx)} ${fine(HOME[1] + dy)}) scale(${fine(scale)}) translate(${fine(-HOME[0])} ${fine(-HOME[1])})`;
}

/** The moment of the flight at which the ball is under (or over) a screen point. */
export function momentUnder([x, y]: Flat, launch: Launch) {
  const along =
    ((x - HOME[0]) * SCREEN_ALONG[0] + (y - HOME[1]) * SCREEN_ALONG[1]) /
    (SCREEN_ALONG[0] ** 2 + SCREEN_ALONG[1] ** 2);
  const [forward] = aimOf(launch.angle);
  const moment = along / METRE / (launch.speed * forward);
  return Math.max(0, Math.min(flightTime(launch), moment));
}
