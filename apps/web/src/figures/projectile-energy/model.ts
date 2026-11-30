/**
 * A ball thrown by a spring launcher, as pure numbers.
 *
 * Lengths are in metres, times in seconds, masses in kilograms and energies in joules.
 * Heights are measured from the point where the ball leaves the launcher, so its height
 * energy is zero there and again where it lands at the same level. The moment of leaving
 * is time zero. Just before it (negative moments) the spring is still pushing the ball up
 * the barrel, so gravity is not the only force yet. Everything the figure moves or prints
 * is derived from here.
 */

export const GRAVITY = 9.8;

export interface Launch {
  /** Speed as the ball leaves the launcher, in metres per second. */
  speed: number;
  /** Angle above the horizontal, in degrees. */
  angle: number;
  /** Mass of the ball, in kilograms. */
  mass: number;
}

/** The launches the idle loop cycles through: three angles, two speeds and two masses. */
export const LAUNCHES: readonly Launch[] = [
  { speed: 10, angle: 60, mass: 2 },
  { speed: 9, angle: 45, mass: 2 },
  { speed: 10, angle: 30, mass: 1 },
];

/** How far the spring pushes the ball along the barrel before letting it go. */
export const STROKE = 0.4;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The unit direction the launcher points in, as [along the bench, up]. */
export const aimOf = (angle: number): [number, number] => [
  Math.cos(radians(angle)),
  Math.sin(radians(angle)),
];

/** How long the ball is in the air before it comes back to the launch height. */
export const flightTime = (launch: Launch) =>
  (2 * launch.speed * Math.sin(radians(launch.angle))) / GRAVITY;

/** How far along the bench the ball lands. */
export const rangeOf = (launch: Launch) =>
  launch.speed * Math.cos(radians(launch.angle)) * flightTime(launch);

/** The greatest height the ball reaches. */
export const peakOf = (launch: Launch) =>
  (launch.speed * Math.sin(radians(launch.angle))) ** 2 / (2 * GRAVITY);

/** How long the spring pushes: a steady push from rest to the launch speed over the stroke. */
export const pushTime = (launch: Launch) => (2 * STROKE) / launch.speed;

/** The moments the figure can show: from the cocked spring to the landing. */
export const clampMoment = (launch: Launch, moment: number) =>
  Math.max(-pushTime(launch), Math.min(flightTime(launch), moment));

/** How fast the ball moves along the barrel at a moment before it leaves. */
const barrelSpeed = (launch: Launch, moment: number) => {
  const before = Math.min(-moment, pushTime(launch));
  return launch.speed * (1 - before / pushTime(launch));
};

/** How far short of the launch point the ball still is at a moment before it leaves. */
export function behindAt(launch: Launch, moment: number) {
  if (moment >= 0) return 0;
  const before = Math.min(-moment, pushTime(launch));
  return launch.speed * before - (launch.speed * before * before) / (2 * pushTime(launch));
}

export interface Place {
  /** Along the bench from the launch point. */
  x: number;
  /** Above the launch point. */
  y: number;
}

/** Where the ball is: x = v cos(theta) t, y = v sin(theta) t - g t^2 / 2. */
export function positionAt(launch: Launch, moment: number): Place {
  const [along, up] = aimOf(launch.angle);
  if (moment < 0) {
    const behind = behindAt(launch, moment);
    return { x: -behind * along, y: -behind * up };
  }
  return {
    x: launch.speed * along * moment,
    y: launch.speed * up * moment - (GRAVITY * moment * moment) / 2,
  };
}

/** The ball's velocity as [along the bench, up]. */
export function velocityAt(launch: Launch, moment: number): [number, number] {
  const [along, up] = aimOf(launch.angle);
  if (moment < 0) {
    const speed = barrelSpeed(launch, moment);
    return [speed * along, speed * up];
  }
  return [launch.speed * along, launch.speed * up - GRAVITY * moment];
}

/** Motion (kinetic) energy: K = m (vx^2 + vy^2) / 2. */
export function motionEnergy(launch: Launch, moment: number) {
  const [vx, vy] = velocityAt(launch, moment);
  return (launch.mass * (vx * vx + vy * vy)) / 2;
}

/** Height (potential) energy: U = m g y, counted from the launch height. */
export const heightEnergy = (launch: Launch, moment: number) =>
  launch.mass * GRAVITY * positionAt(launch, moment).y;

/** The energy the ball leaves the launcher with: all of it motion energy at that moment. */
export const totalEnergy = (launch: Launch) => (launch.mass * launch.speed * launch.speed) / 2;

/** The most energy any launch in the set has: the gauge's glass column holds exactly this. */
export const CAPACITY = Math.max(...LAUNCHES.map(totalEnergy));

/** The heaviest ball in the set. */
export const HEAVIEST = Math.max(...LAUNCHES.map((launch) => launch.mass));

export interface Bands {
  /** Height of the motion band, as a share of the full glass column. */
  motion: number;
  /** Height of the height band, stacked on the motion band. */
  height: number;
  /** Where the set ring sits: the launch total, as a share of the full column. */
  ring: number;
}

/**
 * The gauge at a moment. In flight the two bands always add up to the ring. Before the
 * ball leaves, the spring is still filling the column; once it has `landed` the sand has
 * taken everything.
 */
export function bandsAt(launch: Launch, moment: number, landed = false): Bands {
  const ring = totalEnergy(launch) / CAPACITY;
  if (landed) return { motion: 0, height: 0, ring };
  const at = clampMoment(launch, moment);
  const motion = motionEnergy(launch, at) / CAPACITY;
  if (at < 0) return { motion, height: 0, ring };
  return { motion, height: ring - motion, ring };
}

export interface Reading {
  motion: number;
  height: number;
  total: number;
}

/** Whole joules for the card. The total is rounded first, so the two parts always add up to it. */
export function readingAt(launch: Launch, moment: number, landed = false): Reading {
  if (landed) return { motion: 0, height: 0, total: 0 };
  const at = clampMoment(launch, moment);
  if (at < 0) {
    const motion = Math.round(motionEnergy(launch, at));
    return { motion, height: 0, total: motion };
  }
  const total = Math.round(totalEnergy(launch));
  const motion = Math.min(total, Math.round(motionEnergy(launch, at)));
  return { motion, height: total - motion, total };
}

/** The card's readout, for example `motion 62 J - height 38 J - total 100 J`. */
export function readoutOf(launch: Launch, moment: number, landed = false) {
  const { motion, height, total } = readingAt(launch, moment, landed);
  return `motion ${motion} J - height ${height} J - total ${total} J`;
}

/** A launch in words, for example `10 m/s at 60 degrees, 2 kg`. */
export const launchLabel = (launch: Launch) =>
  `${launch.speed} m/s at ${launch.angle} degrees, ${launch.mass} kg`;

/** The same state in words, for screen readers. */
export function describe(launch: Launch, moment: number, landed = false) {
  const setting = `Launch of ${launchLabel(launch)}.`;
  if (landed) return `${setting} The ball has landed in the sand, which took all of its energy.`;
  const at = clampMoment(launch, moment);
  const { motion, height, total } = readingAt(launch, at);
  if (at < 0) {
    return `${setting} The spring is still pushing the ball, which has ${motion} joules of motion energy so far.`;
  }
  const { x, y } = positionAt(launch, at);
  return `${setting} The ball is ${x.toFixed(1)} metres along and ${Math.max(0, y).toFixed(1)} metres up, with ${motion} joules of motion energy and ${height} joules of height energy: ${total} joules in all.`;
}

/** The flash lamp marks the ball's place this many times, evenly in time, during each flight. */
export const FLASHES = 12;

/** The moment of flash `index`, from 0 (leaving) to FLASHES (landing). */
export const flashMoment = (launch: Launch, index: number) =>
  (flightTime(launch) * index) / FLASHES;

/** How many flash marks the ball has reached at a moment. */
export function flashesPassed(launch: Launch, moment: number) {
  if (moment < 0) return 0;
  const passed = Math.floor((moment / flightTime(launch)) * FLASHES + 1e-6) + 1;
  return Math.max(0, Math.min(FLASHES + 1, passed));
}

/** The next flash moment after (direction 1) or before (direction -1) a moment of the flight. */
export function stepMoment(launch: Launch, moment: number, direction: 1 | -1) {
  const index = (Math.max(0, moment) / flightTime(launch)) * FLASHES;
  const next = direction > 0 ? Math.floor(index + 1e-6) + 1 : Math.ceil(index - 1e-6) - 1;
  return flashMoment(launch, Math.max(0, Math.min(FLASHES, next)));
}

/** Screen seconds for one second of flight: the idle loop plays in slow motion. */
export const SLOW = 2.2;

/** The idle loop, in screen seconds: wait cocked, fly, rest in the sand, then re-aim for the next launch. */
export const TOUR = { hold: 1.1, rest: 1.5, away: 1.2 } as const;

const airSeconds = (launch: Launch) => (pushTime(launch) + flightTime(launch)) * SLOW;

const roundSeconds = (launch: Launch) => TOUR.hold + airSeconds(launch) + TOUR.rest + TOUR.away;

export const TOUR_SECONDS = LAUNCHES.reduce((sum, launch) => sum + roundSeconds(launch), 0);

const wrap = (index: number) => ((index % LAUNCHES.length) + LAUNCHES.length) % LAUNCHES.length;

/** A launch by index, wrapping round the set. */
export const launchOf = (index: number): Launch =>
  LAUNCHES[wrap(index)] ?? { speed: 1, angle: 45, mass: 1 };

/** The second of the idle loop at which launch `index` starts its wait. */
export const tourStart = (index: number) =>
  LAUNCHES.slice(0, wrap(index)).reduce((sum, launch) => sum + roundSeconds(launch), 0);

/** The second at which the spring of launch `index` is let go. */
export const tourFireAt = (index: number) => tourStart(index) + TOUR.hold;

/** The second at which the ball of launch `index` is lifted out of the sand. */
export const tourAwayAt = (index: number) =>
  tourStart(index) + TOUR.hold + airSeconds(launchOf(index)) + TOUR.rest;

export type Phase = "hold" | "fly" | "rest" | "away";

export interface TourFrame {
  phase: Phase;
  /** Which launch this round shows. */
  launch: number;
  /** Which launch the rig is set for: the next one, once the ball has been lifted away. */
  aim: number;
  /** The moment of the flight, from the cocked spring (negative) to the landing. */
  moment: number;
  /** Whether the ball is on the bench. */
  present: boolean;
  /** Whether the ball has come to rest in the sand. */
  landed: boolean;
  /** Screen seconds until this phase ends. */
  left: number;
}

/** The idle loop as a pure function of time. */
export function tourAt(seconds: number): TourFrame {
  let at = ((seconds % TOUR_SECONDS) + TOUR_SECONDS) % TOUR_SECONDS;
  let index = 0;
  while (index < LAUNCHES.length - 1 && at >= roundSeconds(launchOf(index))) {
    at -= roundSeconds(launchOf(index));
    index += 1;
  }
  const launch = launchOf(index);
  const cocked = -pushTime(launch);
  const landing = flightTime(launch);
  const air = airSeconds(launch);
  const round = { launch: index, aim: index, present: true };
  if (at < TOUR.hold) {
    return { ...round, phase: "hold", moment: cocked, landed: false, left: TOUR.hold - at };
  }
  if (at < TOUR.hold + air) {
    const moment = Math.min(landing, cocked + (at - TOUR.hold) / SLOW);
    return { ...round, phase: "fly", moment, landed: false, left: TOUR.hold + air - at };
  }
  const lifted = TOUR.hold + air + TOUR.rest;
  if (at < lifted) {
    return { ...round, phase: "rest", moment: landing, landed: true, left: lifted - at };
  }
  return {
    phase: "away",
    launch: index,
    aim: wrap(index + 1),
    moment: landing,
    present: false,
    landed: true,
    left: lifted + TOUR.away - at,
  };
}
