import {
  corners,
  cylinder,
  depthOf,
  haloOf,
  insetPlan,
  lineOnTop,
  pathOf,
  planOutline,
  ring,
  sideSeam,
  slabOf,
  type Flat,
  type Plan,
  type Plane,
  type Point3,
  type SolidPaths,
} from "../iso/iso-kit";
import * as G from "../iso/lathe.mjs";
import { TRACK } from "./model";
import {
  ACROSS,
  BALL_R,
  BAR,
  BASE,
  BASE_H,
  BELL_MOUTH,
  CLAPPER_AT,
  CLAPPER_R,
  CLOCK,
  DOWN,
  FELT,
  FOOT_H,
  GANTRIES,
  GATE,
  NEAR,
  ORIGIN,
  OUT,
  P,
  POST,
  RAMP,
  STOP_BLOCK,
  SCREEN_OUT,
  UNIT,
  at,
  ballAt,
  onRamp,
  translate,
  type Gantry,
} from "./view";

/** Every static path of the figure, computed once, plus the poses of the parts that swing. */

const join = (paths: string[]) => paths.join("");
const line = (from: Point3, to: Point3) => pathOf([at(from), at(to)]);
const slab = (plan: Plan, z: number, height: number, steps = 4, bevel = 0) =>
  slabOf(plan, z, height, P, steps, bevel);
const byDepth = (points: Plane[]) =>
  [...points].sort((a, b) => depthOf([a[0], a[1], 0], P) - depthOf([b[0], b[1], 0], P));

/** Prisms in the ramp's own tilted frame: one extruded across the ramp, one out of its top face. */
const ACROSS_RAMP = G.frameOf(ORIGIN, ACROSS, DOWN, OUT);
const OUT_OF_RAMP = G.frameOf(ORIGIN, OUT, DOWN, ACROSS);

/** A box lying on the ramp: s along it, y across it, h above its top face. */
const rampBox = (s0: number, s1: number, y0: number, y1: number, h0: number, h1: number) =>
  G.prismOf(
    OUT_OF_RAMP,
    [
      [s0, y0],
      [s1, y0],
      [s1, y1],
      [s0, y1],
    ],
    h0,
    h1,
    P,
  );

/* Base board on feet, with a label plate and a spirit level. */

const LABEL: Plan = { x: 48, y: 23, w: 54, d: 11, r: 2 };
const LEVEL: Plan = { x: 128, y: 24.3, w: 30, d: 8.4, r: 4.2 };
const VIAL = insetPlan(LEVEL, 1.9);
const LEVEL_TOP = 2.6;
const BASE_SCREWS = corners(BASE, 9);

export const BASE_ART = {
  halo: haloOf(BASE, -BASE_H - FOOT_H, BASE_H, P),
  feet: byDepth(corners(BASE, 19)).map(([x, y]) => [
    cylinder(x, y, 7, -BASE_H - FOOT_H, 1.6, P, 28),
    cylinder(x, y, 5.4, -BASE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28),
  ]),
  slab: slab(BASE, -BASE_H, BASE_H, 8, 1.6),
  groove: planOutline(insetPlan(BASE, 4.5), 0, P),
  screwRings: join(BASE_SCREWS.map(([x, y]) => ring(x, y, 2.2, 0, P, 16))),
  screws: BASE_SCREWS.map(([x, y]) => at([x, y, 0])),
  label: slab(LABEL, 0, 0.8),
  labelLine: planOutline(insetPlan(LABEL, 1.6), 0.8, P),
  labelRules: join(
    [42, 30, 38].map((length, row) =>
      lineOnTop(
        [LABEL.x + 8, LABEL.y + 3.4 + row * 2.1],
        [LABEL.x + 8 + length, LABEL.y + 3.4 + row * 2.1],
        0.8,
        P,
      ),
    ),
  ),
  labelScrews: [3.6, LABEL.w - 3.6].map((dx) => at([LABEL.x + dx, LABEL.y + LABEL.d / 2, 0.8])),
  level: slab(LEVEL, 0, LEVEL_TOP, 8, 0.6),
  vial: planOutline(VIAL, LEVEL_TOP, P),
  bubble: ring(LEVEL.x + LEVEL.w / 2, LEVEL.y + LEVEL.d / 2, 1.5, LEVEL_TOP, P, 16),
  vialMarks: join(
    [-3.4, 3.4].map((dx) =>
      lineOnTop(
        [LEVEL.x + LEVEL.w / 2 + dx, VIAL.y],
        [LEVEL.x + LEVEL.w / 2 + dx, VIAL.y + VIAL.d],
        LEVEL_TOP,
        P,
      ),
    ),
  ),
};

/* The two uprights that carry the ramp: a tall telescoping one with a clamp knob, a short block. */

const TALL_FOOT: Plan = { x: 10, y: -14, w: 28, d: 28, r: 2 };
const TALL_OUTER: Plan = { x: 15, y: -10, w: 18, d: 20, r: 2 };
const TALL_INNER: Plan = { x: 18.5, y: -7, w: 11, d: 14, r: 1.5 };
const SHORT_FOOT: Plan = { x: 229, y: -14, w: 28, d: 28, r: 2 };
const SHORT_BLOCK: Plan = { x: 234, y: -10, w: 18, d: 20, r: 2 };
const KNOB = G.frameOf([24, TALL_OUTER.y + TALL_OUTER.d, 15], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const nearScrews = (plan: Plan, z: number): Flat[] =>
  [3.2, plan.w - 3.2].map((dx) => at([plan.x + dx, plan.y + plan.d - 3.2, z]));

export const STAND_ART = {
  feet: [TALL_FOOT, SHORT_FOOT].map((plan) => slab(plan, 0, 2)),
  footScrews: [...nearScrews(TALL_FOOT, 2), ...nearScrews(SHORT_FOOT, 2)],
  outer: slab(TALL_OUTER, 2, 25, 4, 0.6),
  outerSeam: sideSeam(TALL_OUTER, 23.5, P, 4),
  inner: slab(TALL_INNER, 27, 22),
  stem: G.disc(0, 1.6, 1.3, KNOB, P),
  knob: G.disc(1.6, 5.2, 3.7, KNOB, P),
  knobRibs: G.ribsOf(KNOB, 1.6, 5.2, 3.7, 22, P, { least: 0.2 }),
  knobFace: G.circleOf(KNOB, 5.2, 2.1, P, 20),
  block: slab(SHORT_BLOCK, 2, 12.5, 4, 0.6),
};

/* The clock: a pendulum on a post behind the ramp. */

const CLOCK_ARM: Plan = { x: CLOCK.x - 1.8, y: CLOCK.post - 3, w: 3.6, d: 17.5, r: 1.2 };
const CLOCK_PIN: Point3 = [CLOCK.x + 1.8, CLOCK.pivot[1], CLOCK.pivot[2] + 1.4];
const bobAt = (angle: number): Point3 => [
  CLOCK_PIN[0] + Math.sin(angle) * CLOCK.length,
  CLOCK_PIN[1],
  CLOCK_PIN[2] - Math.cos(angle) * CLOCK.length,
];
const BOB_REST = at(bobAt(0));

export const CLOCK_ART = {
  puck: cylinder(CLOCK.x, CLOCK.post, 8, 0, 2.4, P, 32, 0.6),
  collar: cylinder(CLOCK.x, CLOCK.post, 4, 2.4, 2.6, P, 24),
  post: cylinder(CLOCK.x, CLOCK.post, 1.7, 5, CLOCK.pivot[2] - 5, P, 16),
  arm: slab(CLOCK_ARM, CLOCK.pivot[2], 2.8),
  finial: cylinder(CLOCK.x, CLOCK.post, 2.3, CLOCK.pivot[2] + 2.8, 2.4, P, 16),
  pin: [at(CLOCK_PIN)],
  bob: G.sphereOf(bobAt(0), CLOCK.bob, P, { steps: 36 }),
};

/** The pendulum at a share (-1 to 1) of its amplitude: the thread's path and the bob's move. */
export function clockPose(share: number) {
  const centre = at(bobAt(share * CLOCK.amplitude));
  return {
    thread: pathOf([at(CLOCK_PIN), centre]),
    bob: translate([centre[0] - BOB_REST[0], centre[1] - BOB_REST[1]]),
  };
}

/* The ramp: a grooved beam with a ruler strip of counting studs on its near face. */

const STRIP_FROM = -4;
const STRIP_TO = TRACK * UNIT + 7;
const STRIP_TOP = -1.5;
const STRIP_FOOT = -7;
const STUD_H = -4.9;
const SQUARES = new Set(GANTRIES.map((gantry) => gantry.bell * gantry.bell));
const UNITS = Array.from({ length: TRACK + 1 }, (_, index) => index);
const tick = (unit: number, to: number) =>
  line(onRamp(unit * UNIT, NEAR, STRIP_TOP), onRamp(unit * UNIT, NEAR, to));
const postPlan = (gantry: Gantry, y: number): Plan => ({
  x: gantry.x - POST / 2,
  y,
  w: POST,
  d: POST,
  r: 0.4,
});
const postFrom = (gantry: Gantry) => gantry.deck - 8.4;
const post = (gantry: Gantry, y: number) =>
  slab(postPlan(gantry, y), postFrom(gantry), gantry.pivot[2] - postFrom(gantry), 2);
const GATE_RING: Point3[] = [
  onRamp(GATE.from, -GATE.half),
  onRamp(GATE.to, -GATE.half),
  onRamp(GATE.to, GATE.half),
  onRamp(GATE.from, GATE.half),
];
const GATE_PATHS = rampBox(GATE.from, GATE.to, -GATE.half, GATE.half, 0, GATE.height);

export const RAMP_ART = {
  farPosts: GANTRIES.map((gantry) => post(gantry, -RAMP.half - POST)),
  beam: G.prismOf(
    ACROSS_RAMP,
    [
      [RAMP.from, -RAMP.thick],
      [RAMP.to, -RAMP.thick],
      [RAMP.to, 0],
      [RAMP.from, 0],
    ],
    -RAMP.half,
    RAMP.half,
    P,
  ),
  groove: join(
    [-RAMP.groove, RAMP.groove].map((y) => line(onRamp(RAMP.from, y), onRamp(RAMP.to, y))),
  ),
  notch: join(
    [-RAMP.groove, RAMP.groove].map((y) => line(onRamp(RAMP.to, y), onRamp(RAMP.to, 0, -1.7))),
  ),
  strip: G.prismOf(
    ACROSS_RAMP,
    [
      [STRIP_FROM, STRIP_FOOT],
      [STRIP_TO, STRIP_FOOT],
      [STRIP_TO, STRIP_TOP],
      [STRIP_FROM, STRIP_TOP],
    ],
    RAMP.half,
    NEAR,
    P,
  ),
  ticks: join(UNITS.filter((unit) => unit > 0 && !SQUARES.has(unit)).map((unit) => tick(unit, -3))),
  squares: join(UNITS.filter((unit) => SQUARES.has(unit)).map((unit) => tick(unit, STRIP_FOOT))),
  zero: tick(0, STRIP_FOOT),
  studs: UNITS.slice(0, TRACK).map((unit) => at(onRamp((unit + 0.5) * UNIT, NEAR, STUD_H))),
  studSize: Math.round(1.5 * G.scaleOf(P) * 100) / 100,
  stripScrews: [STRIP_FROM + 1.7, STRIP_TO - 1.7].map((s) =>
    at(onRamp(s, NEAR, (STRIP_TOP + STRIP_FOOT) / 2)),
  ),
  backStop: rampBox(-BALL_R - 4.4, -BALL_R - 0.15, -7, 7, 0, 7),
  backStopScrews: [-4, 4].map((y) => at(onRamp(-BALL_R - 2.3, y, 7))),
  slot: pathOf(GATE_RING.map(at), true),
  gate: GATE_PATHS,
  gateClip: GATE_PATHS.fill,
  /** The catch drops straight into the ramp by its own height. */
  gateDrop: [-SCREEN_OUT[0] * GATE.height, -SCREEN_OUT[1] * GATE.height] as Flat,
  felt: rampBox(FELT.from, FELT.to, -5.5, 5.5, 0.6, 7.6),
  stop: rampBox(STOP_BLOCK.from, STOP_BLOCK.to, -8, 8, 0, 8.6),
  stopScrews: [-5, 5].map((y) => at(onRamp((STOP_BLOCK.from + STOP_BLOCK.to) / 2, y, 8.6))),
};

/* The gantries: two posts and a crossbar over the groove, with a bell hung from the bar. */

export const GANTRY_ART = GANTRIES.map((gantry) => ({
  nearPost: post(gantry, NEAR),
  screws: [3.3, 6.5].map((below) => at([gantry.x, NEAR + POST, gantry.deck - below])),
  bar: slab(
    {
      x: gantry.x - POST / 2,
      y: -RAMP.half - POST,
      w: POST,
      d: RAMP.half + POST + NEAR + POST,
      r: 0.4,
    },
    gantry.pivot[2],
    BAR,
    2,
  ),
  barPins: [-RAMP.half - POST / 2, NEAR + POST / 2].map((y) =>
    at([gantry.x, y, gantry.pivot[2] + BAR]),
  ),
}));

const LIP_AT = 13.4;
const LIP_R = 6.4;

/** The bell's outline down its axis from the pivot: a stem, a rounded crown, a waist and a flared lip. */
const BELL_PROFILE: G.Knot[] = [
  [0, 0.6],
  [2.4, 0.6],
  [2.7, 1.9],
  [3.6, 3, 1],
  [5.5, 3.8, 1],
  [9.2, 4.2, 1],
  [11.8, 5.1, 1],
  [LIP_AT, LIP_R, 1],
  [BELL_MOUTH, 7],
];

const HOME = GANTRIES[0]?.pivot ?? ORIGIN;
const CLAPPER_REST = at([HOME[0], HOME[1], HOME[2] - CLAPPER_AT]);

/**
 * A bell hanging at `angle` radians from plumb (positive is downhill), drawn at the first
 * gantry's pivot. The bell is a turned solid, so each angle is a new set of paths; the
 * clapper ball only moves.
 */
function poseAt(angle: number) {
  const axis: Point3 = [Math.sin(angle), 0, -Math.cos(angle)];
  const frame = G.frameOf(HOME, axis, [Math.cos(angle), 0, Math.sin(angle)], [0, -1, 0]);
  const along = (s: number): Point3 => [HOME[0] + axis[0] * s, HOME[1], HOME[2] + axis[2] * s];
  const tip = at(along(CLAPPER_AT));
  return {
    bell: G.solidOf(BELL_PROFILE, frame, P),
    lip: G.arcOf(frame, LIP_AT, LIP_R, P, { slope: 0.9 }),
    rod: pathOf([at(along(BELL_MOUTH - 1)), tip]),
    clapper: translate([tip[0] - CLAPPER_REST[0], tip[1] - CLAPPER_REST[1]]),
  };
}

export type BellPose = ReturnType<typeof poseAt>;

/** Swing angles are drawn in steps this fine: under a fifth of a pixel at the bell's lip. */
const SWING_STEP = 0.006;
const POSES = new Map<number, BellPose>();

/**
 * The pose for a swing angle. Turning a bell costs over a millisecond, so poses are kept by
 * angle step and shared by every bell (and every copy of the figure on the page).
 */
export function bellPose(angle: number): BellPose {
  const step = Math.round(angle / SWING_STEP);
  let pose = POSES.get(step);
  if (!pose) {
    pose = poseAt(step * SWING_STEP);
    POSES.set(step, pose);
  }
  return pose;
}

export const BELL_AT_REST = bellPose(0);
export const BELL_CLAPPER = G.sphereOf([HOME[0], HOME[1], HOME[2] - CLAPPER_AT], CLAPPER_R, P, {
  steps: 20,
});

/** Each bell is the first one, moved to its own gantry. */
export const BELL_PLACES = GANTRIES.map((gantry) => {
  const [x, y] = at(gantry.pivot);
  const [x0, y0] = at(HOME);
  return translate([x - x0, y - y0]);
});

/* The ball, built at the release point and moved along the ramp. */

const SHADOW: Flat[] = Array.from({ length: 20 }, (_, index) => {
  const turn = (index / 20) * Math.PI * 2;
  return at(onRamp(1.2 + Math.cos(turn) * 5.6, Math.sin(turn) * 4.2, 0.05));
});

export const BALL_ART: { ball: SolidPaths; shadow: string } = {
  ball: G.sphereOf(ballAt(0), BALL_R, P, { steps: 56 }),
  shadow: pathOf(SHADOW, true),
};
