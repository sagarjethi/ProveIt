import { boxCorners, fitProjection, iso, type Flat, type Plan, type Point3 } from "../iso/iso-kit";
import { BELLS, STOP, bellDistance } from "./model";

/** World layout of the bell ramp. Units are about 1 px of the real thing: x and y on the floor, z up. */

export const WIDTH = 640;
export const HEIGHT = 392;
export const AZIMUTH = 60;

/** World units of ramp for one model unit of distance. */
export const UNIT = 10;

const SLOPE = (9 * Math.PI) / 180;
/** Down the ramp, straight out of its top face, and across it. */
export const DOWN: Point3 = [Math.cos(SLOPE), 0, -Math.sin(SLOPE)];
export const OUT: Point3 = [Math.sin(SLOPE), 0, Math.cos(SLOPE)];
export const ACROSS: Point3 = [0, 1, 0];

/** The point on the ramp's top face under the ball at the release point. */
export const ORIGIN: Point3 = [0, 0, 60];

/** A point given along the ramp (s), across it (y) and above its top face (h). */
export const onRamp = (s: number, y = 0, h = 0): Point3 => [
  ORIGIN[0] + DOWN[0] * s + OUT[0] * h,
  y,
  ORIGIN[2] + DOWN[2] * s + OUT[2] * h,
];

export const BALL_R = 6.5;

export const FELT = { from: STOP * UNIT + BALL_R, to: STOP * UNIT + BALL_R + 1.6 };
export const STOP_BLOCK = { from: FELT.to, to: FELT.to + 6.5 };

export const RAMP = { from: -17, to: STOP_BLOCK.to + 4, half: 16, thick: 9, groove: 2.4 };

/** Height of the ball's centre above the top face: it sits a little way into the groove. */
export const BALL_H = Math.sqrt(BALL_R * BALL_R - RAMP.groove * RAMP.groove);

/** The ball's centre after rolling `distance` model units. */
export const ballAt = (distance: number): Point3 => onRamp(distance * UNIT, 0, BALL_H);

export const BASE: Plan = { x: -32, y: -47, w: 318, d: 85, r: 8 };
export const BASE_H = 7;
export const FOOT_H = 5;

export const POST = 2.6;
export const BAR = 2.6;
export const STRIP = 0.7;
export const NEAR = RAMP.half + STRIP;

/** The bell assembly, measured down its own axis from the pivot under the crossbar. */
export const CLAPPER_R = 1.3;
export const CLAPPER_AT = 21;
export const BELL_MOUTH = 14;
/** How far the clapper dips into the ball's path, so the ball has to push it aside. */
const DIP = 0.4;

export interface Gantry {
  bell: number;
  /** Floor position of the bell: straight above the ball's centre as it passes. */
  x: number;
  /** The pivot the bell swings on, under the middle of the crossbar. */
  pivot: Point3;
  /** Height of the ramp's top face at the posts. */
  deck: number;
}

export const GANTRIES: Gantry[] = Array.from({ length: BELLS }, (_, index) => {
  const bell = index + 1;
  const [x, , z] = ballAt(bellDistance(bell));
  const pivot: Point3 = [x, 0, z + BALL_R - DIP + CLAPPER_R + CLAPPER_AT];
  return { bell, x, pivot, deck: ORIGIN[2] - Math.tan(SLOPE) * x };
});

export const CLOCK = {
  x: 204,
  post: -36,
  pivot: [204, -24, 81] as Point3,
  length: 40,
  bob: 4.6,
  amplitude: (16 * Math.PI) / 180,
};

export const GATE = { from: BALL_R + 0.2, to: BALL_R + 1.4, half: 4.5, height: 6 };

const first = GANTRIES[0];

export const P = fitProjection(
  [
    ...boxCorners(BASE, -BASE_H - FOOT_H, 0),
    ...(first
      ? boxCorners({ x: first.x - 2, y: -19, w: 4, d: 38, r: 0 }, 0, first.pivot[2] + BAR)
      : []),
    [CLOCK.x, CLOCK.post, CLOCK.pivot[2] + 7],
  ],
  WIDTH,
  HEIGHT,
  { pad: 14, azimuth: AZIMUTH },
);

export const at = (point: Point3): Flat => iso(point, P);

const minus = (a: Flat, b: Flat): Flat => [a[0] - b[0], a[1] - b[1]];
const HOME = at(onRamp(0));
/** Screen vectors of one world unit down the ramp and one straight out of it. */
export const SCREEN_DOWN = minus(at(onRamp(1)), HOME);
export const SCREEN_OUT = minus(at(onRamp(0, 0, 1)), HOME);

const fine = (value: number) => Math.round(value * 100) / 100;

export const translate = ([x, y]: Flat) => `translate(${fine(x)} ${fine(y)})`;

/** Moves the ball's group from the release point to `distance` model units down the ramp. */
export const rollTo = (distance: number) =>
  translate([SCREEN_DOWN[0] * distance * UNIT, SCREEN_DOWN[1] * distance * UNIT]);

/** The distance down the ramp, in model units, of the ramp point nearest a screen point. */
export function distanceUnder([x, y]: Flat) {
  const start = at(ballAt(0));
  const along =
    ((x - start[0]) * SCREEN_DOWN[0] + (y - start[1]) * SCREEN_DOWN[1]) /
    (SCREEN_DOWN[0] ** 2 + SCREEN_DOWN[1] ** 2);
  return Math.max(0, Math.min(STOP, along / UNIT));
}
