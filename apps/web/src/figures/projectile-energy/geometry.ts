import {
  circleRing,
  corners,
  cylinder,
  depthOf,
  dotGrid,
  haloOf,
  insetPlan,
  lineOnTop,
  pathOf,
  planOutline,
  ring,
  sideArc,
  slabOf,
  topTicks,
  type Flat,
  type Plan,
  type Plane,
  type Point3,
  type SolidPaths,
} from "../iso/iso-kit";
import * as G from "../iso/lathe.mjs";
import { FLASHES, LAUNCHES, aimOf, flashMoment, positionAt } from "./model";
import {
  BALL_R,
  BARREL,
  BASE,
  BASE_H,
  BOARD,
  FOOT_H,
  GAUGE,
  GRID,
  LAUNCH,
  METRE,
  P,
  PLATE,
  SAND_Z,
  SCREEN_UP,
  SMALLEST_R,
  TRAVEL,
  TRAY,
  TRAY_RIM,
  at,
} from "./view";

/** Every static path of the figure, computed once, plus the poses of the parts that change shape. */

const join = (paths: string[]) => paths.join("");
const line = (from: Point3, to: Point3) => pathOf([at(from), at(to)]);
const slab = (plan: Plan, z: number, height: number, steps = 4, bevel = 0) =>
  slabOf(plan, z, height, P, steps, bevel);
const byDepth = (points: Plane[]) =>
  [...points].sort((a, b) => depthOf([a[0], a[1], 0], P) - depthOf([b[0], b[1], 0], P));

/** A frame for flat parts standing in the plane of the flight: polygons are [x, z], extruded along y. */
const UPRIGHT = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);

/* Base board on feet, with a metre rule along the front and a label plate. */

const RULE: Plan = { x: -6, y: 21, w: GRID.to + 12, d: 7, r: 1 };
const RULE_TOP = 0.6;
const LABEL: Plan = { x: -44, y: 19.5, w: 30, d: 10, r: 2 };
const BASE_SCREWS = corners(BASE, 9);
const RULE_TICKS = topTicks(0, GRID.to, METRE / 5, 5, RULE.y, RULE_TOP, [2.2, 4.2], P);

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
  rule: slab(RULE, 0, RULE_TOP, 3),
  ruleMinor: RULE_TICKS.minor,
  ruleMajor: RULE_TICKS.major,
  ruleScrews: [2.6, RULE.w - 2.6].map((dx) => at([RULE.x + dx, RULE.y + 5.2, RULE_TOP])),
  label: slab(LABEL, 0, 0.8),
  labelLine: planOutline(insetPlan(LABEL, 1.6), 0.8, P),
  labelRules: join(
    [20, 13, 17].map((length, row) =>
      lineOnTop(
        [LABEL.x + 6.5, LABEL.y + 3 + row * 2],
        [LABEL.x + 6.5 + length, LABEL.y + 3 + row * 2],
        0.8,
        P,
      ),
    ),
  ),
  labelScrews: [3.3, LABEL.w - 3.3].map((dx) => at([LABEL.x + dx, LABEL.y + LABEL.d / 2, 0.8])),
};

/* The backboard and its printed grid of metre squares. */

const BOARD_PLAN: Plan = {
  x: BOARD.from,
  y: BOARD.back,
  w: BOARD.to - BOARD.from,
  d: BOARD.front - BOARD.back,
  r: 0.5,
};
const GRID_TOP = LAUNCH[2] + GRID.squares * METRE;
const onBoard = (x: number, z: number): Point3 => [x, BOARD.front, z];
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);
const CLAMPS = [3 * METRE - 5, 6 * METRE - 5].map((x): Plan => ({
  x,
  y: BOARD.front,
  w: 10,
  d: 6.5,
  r: 1,
}));

export const BOARD_ART = {
  slab: slab(BOARD_PLAN, 0, BOARD.top, 2),
  frame: pathOf(
    [
      onBoard(GRID.from, LAUNCH[2]),
      onBoard(GRID.to, LAUNCH[2]),
      onBoard(GRID.to, GRID_TOP),
      onBoard(GRID.from, GRID_TOP),
    ].map(at),
    true,
  ),
  rows: join(
    range(LAUNCH[2] + METRE, GRID_TOP - METRE, METRE).map((z) =>
      line(onBoard(GRID.from, z), onBoard(GRID.to, z)),
    ),
  ),
  columns: join(
    range(GRID.from + METRE, GRID.to - METRE, METRE)
      .filter((x) => x !== 0)
      .map((x) => line(onBoard(x, LAUNCH[2]), onBoard(x, GRID_TOP))),
  ),
  /** The column through the launch point and the row at the launch height. */
  zero: line(onBoard(0, LAUNCH[2]), onBoard(0, GRID_TOP)),
  level: line(onBoard(GRID.from, LAUNCH[2]), onBoard(GRID.to, LAUNCH[2])),
  screws: [
    onBoard(BOARD.from + 3, BOARD.top - 3),
    onBoard(BOARD.to - 3, BOARD.top - 3),
    onBoard(BOARD.to - 3, 4),
    onBoard((BOARD.from + BOARD.to) / 2, BOARD.top - 3),
  ].map(at),
  /** Two clamp blocks hold the foot of the board to the base. */
  clamps: CLAMPS.map((plan) => slab(plan, 0, 4.5, 3, 0.4)),
  clampScrews: CLAMPS.map((plan) => at([plan.x + plan.w / 2, plan.y + plan.d / 2 + 0.6, 4.5])),
};

/** The flash marks of a launch: where the ball's centre is, seen against the board, at each flash. */
export const TRACES: Flat[][] = LAUNCHES.map((launch) =>
  Array.from({ length: FLASHES + 1 }, (_, index) => {
    const { x, y } = positionAt(launch, flashMoment(launch, index));
    return at(onBoard(x * METRE, LAUNCH[2] + y * METRE));
  }),
);
export const TRACE_SIZE = Math.round(1.25 * G.scaleOf(P) * 100) / 100;

/* The landing tray: a shallow box of sand on a post, level with the launch point. */

const TRAY_X = TRAY.x + TRAY.w / 2;
const TRAY_Y = TRAY.y + TRAY.d / 2;
const TRAY_FLOOR = SAND_Z - 5.5;
const TRAY_WALL = 1.5;
const OPENING = insetPlan(TRAY, TRAY_WALL);
/** How much of the sand the near walls hide, looking down into the tray. */
const HIDDEN = (TRAY_RIM - SAND_Z) / Math.tan((30 * Math.PI) / 180);
const VIEW = G.viewOf(P);
const SAND_X1 = OPENING.x + OPENING.w - (HIDDEN * VIEW[0]) / Math.hypot(VIEW[0], VIEW[1]);
const SAND_Y1 = OPENING.y + OPENING.d - (HIDDEN * VIEW[1]) / Math.hypot(VIEW[0], VIEW[1]);
const SAND: Plane[] = [
  [OPENING.x, OPENING.y],
  [SAND_X1, OPENING.y],
  [SAND_X1, SAND_Y1],
  [OPENING.x, SAND_Y1],
];

export const TRAY_ART = {
  puck: cylinder(TRAY_X, TRAY_Y, 9, 0, 2.4, P, 32, 0.6),
  collar: cylinder(TRAY_X, TRAY_Y, 4.6, 2.4, 2.6, P, 24),
  post: cylinder(TRAY_X, TRAY_Y, 2.6, 5, TRAY_FLOOR - 7, P, 20),
  boss: cylinder(TRAY_X, TRAY_Y, 5, TRAY_FLOOR - 2, 2, P, 24),
  box: slab(TRAY, TRAY_FLOOR, TRAY_RIM - TRAY_FLOOR, 4, 0.5),
  opening: planOutline(OPENING, TRAY_RIM, P, 4),
  sand: pathOf(
    SAND.map(([x, y]) => at([x, y, SAND_Z])),
    true,
  ),
  /** The inside corner where the far wall meets the left wall. */
  corner: line([OPENING.x, OPENING.y, SAND_Z], [OPENING.x, OPENING.y, TRAY_RIM]),
  grains: dotGrid(OPENING.x + 2.2, OPENING.y + 1.6, 14, 3, 2.9, SAND_Z, P),
  screws: [3, TRAY.w - 3].map((dx) =>
    at([TRAY.x + dx, TRAY.y + TRAY.d, (TRAY_FLOOR + TRAY_RIM) / 2]),
  ),
};

/** The arm the barrel swings on, flat against the quadrant plate. */
const ARM = { back: BARREL.breech + 4, half: 2.6, from: PLATE.front, to: -BALL_R - 0.1 };
/** The arm's round end, about the pivot at the launch point. */
const ARM_END = Array.from({ length: 9 }, (_, index) => ((index - 4) / 8) * Math.PI);

/* The launcher's fixed parts: a foot, a block and a quadrant plate with a scale of degrees. */

const FOOT: Plan = { x: -42, y: BOARD.front, w: 54, d: 21, r: 2 };
const BLOCK: Plan = { x: -5, y: BOARD.front, w: 12, d: 8, r: 1 };
const BLOCK_TOP = LAUNCH[2] - PLATE.radius;
const QUADRANT: Array<[number, number]> = [
  ...Array.from({ length: 25 }, (_, index): [number, number] => {
    const turn = (index / 24) * (Math.PI / 2);
    return [LAUNCH[0] - Math.cos(turn) * PLATE.radius, LAUNCH[2] - Math.sin(turn) * PLATE.radius];
  }),
  [LAUNCH[0] + 5, BLOCK_TOP],
  [LAUNCH[0] + 5, LAUNCH[2] + 5],
  [LAUNCH[0] - PLATE.radius, LAUNCH[2] + 5],
];
/** A point on the plate's face, `reach` from the launch point, `degrees` below the horizontal behind it. */
const onPlate = (degrees: number, reach: number): Point3 => {
  const [along, up] = aimOf(degrees);
  return [LAUNCH[0] - along * reach, PLATE.front, LAUNCH[2] - up * reach];
};
const degreeTick = (degrees: number, length: number) =>
  line(onPlate(degrees, PLATE.radius), onPlate(degrees, PLATE.radius - length));
const DEGREES = range(0, 80, 5);

export const LAUNCHER_ART = {
  foot: slab(FOOT, 0, 3, 4, 0.5),
  footScrews: [
    [FOOT.x + 4, FOOT.y + FOOT.d - 4],
    [FOOT.x + FOOT.w - 4, FOOT.y + FOOT.d - 4],
  ].map(([x, y]) => at([x ?? 0, y ?? 0, 3])),
  block: slab(BLOCK, 3, BLOCK_TOP - 3),
  plate: G.prismOf(UPRIGHT, QUADRANT, PLATE.back, PLATE.front, P),
  fine: join(
    DEGREES.filter((degrees) => degrees % 10 !== 0).map((degrees) => degreeTick(degrees, 1.5)),
  ),
  tens: join(
    DEGREES.filter((degrees) => degrees % 10 === 0 && degrees % 30 !== 0).map((degrees) =>
      degreeTick(degrees, 2.5),
    ),
  ),
  thirties: join(
    DEGREES.filter((degrees) => degrees % 30 === 0).map((degrees) => degreeTick(degrees, 3.7)),
  ),
  plateScrews: [
    onPlate(8, 8),
    onPlate(45, 21),
    [LAUNCH[0] + 2.4, PLATE.front, LAUNCH[2] - 22] as Point3,
  ].map(at),
  /** The edge of the scale, which the degree marks hang from. */
  arc: pathOf(range(0, 82, 2).map((degrees) => at(onPlate(degrees, PLATE.radius)))),
  /** The pivot bolt on the face of the swinging arm, at the launch point. */
  pivotRing: pathOf(
    Array.from({ length: 16 }, (_, index) => {
      const turn = (index / 16) * Math.PI * 2;
      return at([LAUNCH[0] + Math.cos(turn) * 1.5, ARM.to, LAUNCH[2] + Math.sin(turn) * 1.5]);
    }),
    true,
  ),
  pivot: [at([LAUNCH[0], ARM.to, LAUNCH[2]])],
};

/* The barrel, which swings about the launch point, and the plunger that slides out of it. */

/** How far the pad reaches for the smallest ball: the plunger is built at this, its longest. */
const REACH = BALL_R - SMALLEST_R;
const GLAND_RING = circleRing(0, 0, BARREL.rod + 0.45, 20);

function poseAt(degrees: number) {
  const [along, up] = aimOf(degrees);
  const axis: Point3 = [along, 0, up];
  const frame = G.frameAlong(LAUNCH, axis);
  const onAxis = (s: number, across: number): [number, number] => [
    LAUNCH[0] + along * s - up * across,
    LAUNCH[2] + up * s + along * across,
  ];
  const home = at(LAUNCH);
  const step = at([LAUNCH[0] + along, 0, LAUNCH[2] + up]);
  return {
    arm: G.prismOf(
      UPRIGHT,
      [
        onAxis(ARM.back, -ARM.half),
        ...ARM_END.map((turn) => onAxis(Math.cos(turn) * ARM.half, Math.sin(turn) * ARM.half)),
        onAxis(ARM.back, ARM.half),
      ],
      ARM.from,
      ARM.to,
      P,
    ),
    cap: G.disc(BARREL.cap, BARREL.breech, BARREL.radius + 0.6, frame, P),
    body: G.disc(BARREL.breech, BARREL.muzzle, BARREL.radius, frame, P),
    grip: G.ribsOf(frame, BARREL.breech, BARREL.breech + 4.5, BARREL.radius, 22, P, {
      least: 0.2,
      seams: "last",
    }),
    band: G.arcOf(frame, BARREL.muzzle - 3, BARREL.radius, P),
    gland: G.disc(BARREL.muzzle, BARREL.gland, 2.9, frame, P),
    rod: G.disc(
      BARREL.gland - TRAVEL - REACH - 1,
      REACH - BALL_R - BARREL.padThick,
      BARREL.rod,
      frame,
      P,
    ),
    pad: G.disc(REACH - BALL_R - BARREL.padThick, REACH - BALL_R, BARREL.pad, frame, P),
    /** Everything in front of the gland's face: the plunger rod is only drawn here. */
    clip: G.prismOf(frame, GLAND_RING, BARREL.gland, BARREL.gland + 60, P).fill,
    frame,
    /** The screen step of one world unit along the barrel. */
    axis: [step[0] - home[0], step[1] - home[1]] as Flat,
  };
}

export type LauncherPose = ReturnType<typeof poseAt>;

/** Angles are drawn in steps this fine: about a quarter of a pixel at the breech. */
const AIM_STEP = 0.4;
const POSES = new Map<number, LauncherPose>();

/**
 * The launcher at an angle in degrees. Turning five round parts costs about a millisecond,
 * so poses are kept by angle step and shared by every copy of the figure on the page.
 */
export function launcherPose(degrees: number): LauncherPose {
  const step = Math.round(degrees / AIM_STEP);
  let pose = POSES.get(step);
  if (!pose) {
    pose = poseAt(step * AIM_STEP);
    POSES.set(step, pose);
  }
  return pose;
}

const TURNS = 6;
const PER_TURN = 12;

/**
 * The coil spring round the plunger rod, from the gland's face to the back of the pad,
 * `shift` world units from where the plunger is built. The far half of each turn goes
 * behind the rod and the near half in front of it.
 */
export function springPaths(pose: LauncherPose, shift: number) {
  const from = BARREL.gland;
  const to = REACH - BALL_R - BARREL.padThick + shift;
  const count = TURNS * PER_TURN;
  const back: string[] = [];
  const front: string[] = [];
  const points = Array.from({ length: count + 1 }, (_, index) =>
    at(
      G.pointOf(
        pose.frame,
        from + ((to - from) * index) / count,
        BARREL.spring,
        (index / PER_TURN) * Math.PI * 2,
      ),
    ),
  );
  let run: Flat[] = [];
  let near = false;
  const close = () => {
    if (run.length > 1) (near ? front : back).push(pathOf(run));
  };
  points.slice(1).forEach((point, index) => {
    const middle = ((index + 0.5) / PER_TURN) * Math.PI * 2;
    const facing = G.dot3(G.radialOf(pose.frame, middle), VIEW) > 0;
    if (index === 0 || facing !== near) {
      close();
      run = [points[index] ?? point];
    }
    run.push(point);
    near = facing;
  });
  close();
  return { back: back.join(""), front: front.join("") };
}

/**
 * How far along the barrel the plunger group moves from where it is built: `behind` world
 * units short of the launch point, reaching a little further for a ball of smaller `radius`.
 */
export const plungerShift = (behind: number, radius: number) => BALL_R - radius - behind - REACH;

/* The ball, built full size at the launch point, and the shadow it throws on the board. */

export const BALL_ART: { ball: SolidPaths; shadow: string } = {
  ball: G.sphereOf(LAUNCH, BALL_R, P, { steps: 56 }),
  shadow: pathOf(
    Array.from({ length: 20 }, (_, index) => {
      const turn = (index / 20) * Math.PI * 2;
      return at(onBoard(LAUNCH[0] + Math.cos(turn) * 4.6, LAUNCH[2] + Math.sin(turn) * 4.6));
    }),
    true,
  ),
};

/* The energy gauge: a glass column on a socket in front of a scale plate, with a set ring. */

const SCALE: Plan = { x: GAUGE.x - 14, y: GAUGE.y - 10, w: 28, d: 2, r: 0 };
const SCALE_TOP = GAUGE.top + 7;
const SCALE_FACE = SCALE.y + SCALE.d;
const SCALE_FOOT: Plan = { x: GAUGE.x - 17, y: GAUGE.y - 12, w: 34, d: 6, r: 1.5 };
const STEPS = 10;
const stepZ = (index: number) => GAUGE.floor + (GAUGE.full * index) / STEPS;
const scaleLine = (z: number, from: number, to: number) =>
  line([from, SCALE_FACE, z], [to, SCALE_FACE, z]);
const SCALE_LEFT = SCALE.x;
const SCALE_RIGHT = SCALE.x + SCALE.w;
const SHINE = (-70 * Math.PI) / 180 + Math.atan2(VIEW[1], VIEW[0]);
const shinePoint = (z: number): Point3 => [
  GAUGE.x + Math.cos(SHINE) * GAUGE.glass * 0.98,
  GAUGE.y + Math.sin(SHINE) * GAUGE.glass * 0.98,
  z,
];
const SCREW = G.frameAlong(
  [GAUGE.x + GAUGE.glass + 1.6, GAUGE.y, GAUGE.floor + GAUGE.collar / 2],
  [1, 0, 0],
);
const GLASS = cylinder(GAUGE.x, GAUGE.y, GAUGE.glass, GAUGE.floor, GAUGE.top - GAUGE.floor, P, 40);

export const GAUGE_ART = {
  foot: slab(SCALE_FOOT, 0, 2.2, 4, 0.4),
  scale: slab(SCALE, 2.2, SCALE_TOP - 2.2, 2),
  /** A full rule for every tenth of the column and a short one on each edge between. */
  tenths: join(
    range(1, STEPS - 1, 1).map((index) => scaleLine(stepZ(index), SCALE_LEFT, SCALE_RIGHT)),
  ),
  ends: join([0, STEPS].map((index) => scaleLine(stepZ(index), SCALE_LEFT, SCALE_RIGHT))),
  halves: join(
    range(0, STEPS - 1, 1).flatMap((index) => [
      scaleLine(stepZ(index + 0.5), SCALE_LEFT, SCALE_LEFT + 3),
      scaleLine(stepZ(index + 0.5), SCALE_RIGHT - 3, SCALE_RIGHT),
    ]),
  ),
  /** The near edge of the scale's face, which the rules run to. */
  scaleEdge: line([SCALE_RIGHT, SCALE_FACE, 2.2], [SCALE_RIGHT, SCALE_FACE, SCALE_TOP]),
  scaleScrews: [
    [SCALE_LEFT + 2.4, SCALE_TOP - 2.6],
    [SCALE_RIGHT - 2.4, SCALE_TOP - 2.6],
  ].map(([x, z]) => at([x ?? 0, SCALE_FACE, z ?? 0])),
  socket: cylinder(GAUGE.x, GAUGE.y, 10.5, 0, 5, P, 40, 0.8),
  socketSeam: sideArc(GAUGE.x, GAUGE.y, 10.5, 1.6, P, 24),
  neck: cylinder(GAUGE.x, GAUGE.y, 8.4, 5, GAUGE.floor - 5, P, 36),
  glass: GLASS,
  /** A streak of light down the glass, from the socket to the cap. */
  shine: line(shinePoint(GAUGE.floor), shinePoint(GAUGE.top)),
  /** Rules round the column, one every five joules: they show wherever the height band is. */
  rules: join(
    range(1, 2 * STEPS - 1, 1).map((index) =>
      sideArc(GAUGE.x, GAUGE.y, GAUGE.bore, stepZ(index / 2), P, 16),
    ),
  ),
  cap: cylinder(GAUGE.x, GAUGE.y, 8.4, GAUGE.top, 3, P, 36, 0.5),
  capKnob: cylinder(GAUGE.x, GAUGE.y, 2.6, GAUGE.top + 3, 2.2, P, 20),
  /** The set ring, built at the bottom of the column and slid up to the launch total. */
  collar: cylinder(GAUGE.x, GAUGE.y, GAUGE.glass + 1.6, GAUGE.floor, GAUGE.collar, P, 40),
  collarScrew: G.disc(0, 2.6, 1.5, SCREW, P),
  collarStem: G.disc(-0.4, 0, 0.8, SCREW, P),
  /** The glass above the ring: this outline moves up with the ring and clips a second copy of the glass. */
  above: cylinder(GAUGE.x, GAUGE.y, GAUGE.glass + 0.4, GAUGE.floor + GAUGE.collar, 240, P, 40).fill,
};

/* The liquid in the column: bands between two levels, rebuilt as the levels move. */

const RIM: Flat[] = circleRing(GAUGE.x, GAUGE.y, GAUGE.bore, 48).map(([x, y]) =>
  at([x, y, GAUGE.floor]),
);
const leftmost = RIM.reduce(
  (best, point, index) => (point[0] < (RIM[best]?.[0] ?? 0) ? index : best),
  0,
);
const rightmost = RIM.reduce(
  (best, point, index) => (point[0] > (RIM[best]?.[0] ?? 0) ? index : best),
  0,
);
const walk = (from: number, to: number, step: 1 | -1) => {
  const points: Flat[] = [];
  for (let index = from; ; index = (index + step + RIM.length) % RIM.length) {
    const point = RIM[index];
    if (point) points.push(point);
    if (index === to) return points;
  }
};
const lowest = (points: Flat[]) => Math.max(...points.map(([, y]) => y));
const ways: [Flat[], Flat[]] = [walk(leftmost, rightmost, 1), walk(leftmost, rightmost, -1)];
/** The near half of the column's rim from left to right, and the far half from right to left. */
const NEAR = lowest(ways[0]) > lowest(ways[1]) ? ways[0] : ways[1];
const FAR = [...(NEAR === ways[0] ? ways[1] : ways[0])].reverse();
const RISE = SCREEN_UP[1];
const tenth = (value: number) => Math.round(value * 10) / 10;
const lifted = (points: Flat[], height: number) =>
  points.map(([x, y]) => `${tenth(x)} ${tenth(y + RISE * height)}`).join("L");

/** The outline of the liquid between two heights above the column's floor, in world units. */
export const bandPath = (from: number, to: number) =>
  to - from < 0.02 ? "" : `M${lifted(NEAR, from)}L${lifted(FAR, to)}Z`;

/**
 * The upper band, seen through the glass: it starts behind the lower band's top surface,
 * which shows through it, so its foot is the far half of the rim.
 */
const FAR_BACK = [...FAR].reverse();
export const upperBandPath = (from: number, to: number) =>
  to - from < 0.02 ? "" : `M${lifted(FAR_BACK, from)}L${lifted(FAR, to)}Z`;

/** The liquid's top surface at a height above the column's floor. */
export const surfacePath = (height: number) => `M${lifted(NEAR, height)}L${lifted(FAR, height)}Z`;

/** The screen step that lifts the set ring `height` world units up the column. */
export const ringLift = (height: number): Flat => [0, RISE * height];
