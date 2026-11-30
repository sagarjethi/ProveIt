/**
 * Galileo's inclined plane, as pure numbers.
 *
 * Time is counted in ticks (the equal beats of the clock) and distance in ramp units.
 * A ball that starts from rest and speeds up steadily covers s = (a / 2) t^2, and the
 * units are chosen so that a / 2 is one unit per tick squared: after t ticks it has
 * rolled t * t units. Everything the figure moves or prints is derived from here.
 */

/** Bells on the ramp, one for each whole tick of the roll. */
export const BELLS = 5;

/** Half the acceleration, in ramp units per tick squared. */
export const HALF_ACCELERATION = 1;

/** Distance rolled from rest after `tick` ticks. */
export const distanceAt = (tick: number) => HALF_ACCELERATION * tick * tick;

/** The time, in ticks, at which the ball has rolled `distance` units. */
export const tickAt = (distance: number) => Math.sqrt(Math.max(0, distance) / HALF_ACCELERATION);

/** Speed in units per tick at a given time: it grows by the same amount every tick. */
export const speedAt = (tick: number) => 2 * HALF_ACCELERATION * tick;

/** Where bell `bell` (1-based) hangs: the distance covered in that many whole ticks. */
export const bellDistance = (bell: number) => distanceAt(bell);

/** The stretch of ramp between bell `bell - 1` and bell `bell`. */
export const gapOf = (bell: number) => bellDistance(bell) - bellDistance(bell - 1);

/** The tick on which bell `bell` rings. */
export const strikeTick = (bell: number) => tickAt(bellDistance(bell));

const BELL_NUMBERS = Array.from({ length: BELLS }, (_, index) => index + 1);

/** Bell positions along the ramp: 1, 4, 9, 16, 25. */
export const BELL_DISTANCES: readonly number[] = BELL_NUMBERS.map(bellDistance);

/** The gaps between neighbouring bells: 1, 3, 5, 7, 9. */
export const GAPS: readonly number[] = BELL_NUMBERS.map(gapOf);

/** The marked length of the ramp, from the release point to the last bell. */
export const TRACK = bellDistance(BELLS);

/** Where the felt stop catches the ball, just past the last bell. */
export const STOP = TRACK + 0.45;

/** How many bells the ball has reached once it has rolled `distance` units. */
export const bellsPassed = (distance: number) =>
  BELL_DISTANCES.filter((at) => at <= distance + 1e-9).length;

/** How many whole-unit studs the ball's centre has rolled over. */
export const studsPassed = (distance: number) =>
  Math.max(0, Math.min(TRACK, Math.floor(distance + 0.5 + 1e-9)));

export interface Reading {
  /** The last bell that rang, which is also the number of whole ticks so far. */
  tick: number;
  /** The gap the ball crossed during that tick. */
  gap: number;
  /** The distance from the release point to that bell. */
  total: number;
}

export function readingAt(distance: number): Reading {
  const tick = bellsPassed(distance);
  return { tick, gap: tick > 0 ? gapOf(tick) : 0, total: bellDistance(tick) };
}

/** The card's readout, for example `tick 3 - gap 5 - total 9`. */
export function readoutOf(distance: number) {
  const { tick, gap, total } = readingAt(distance);
  return `tick ${tick} - gap ${gap} - total ${total}`;
}

/** The same state in words, for screen readers. */
export function describe(distance: number) {
  const { tick, gap, total } = readingAt(distance);
  if (tick === 0) return "The ball is before the first bell.";
  const sum = GAPS.slice(0, tick).join(" + ");
  const bells = tick === 1 ? "1 bell has" : `${tick} bells have`;
  return `${bells} rung. The last gap was ${gap} units and the total is ${total} units: ${sum} = ${tick} times ${tick}.`;
}

export interface Strike {
  bell: number;
  /** 1 when the ball passes downhill, -1 when it is pushed back uphill. */
  direction: 1 | -1;
}

/** The bells the ball passes while moving from one distance to another, in the order it meets them. */
export function strikesBetween(from: number, to: number): Strike[] {
  if (to > from) {
    return BELL_NUMBERS.filter((bell) => from < bellDistance(bell) && bellDistance(bell) <= to).map(
      (bell) => ({ bell, direction: 1 }),
    );
  }
  return BELL_NUMBERS.filter((bell) => to < bellDistance(bell) && bellDistance(bell) <= from)
    .reverse()
    .map((bell) => ({ bell, direction: -1 }));
}

/**
 * The clock pendulum, as a share of its amplitude. It is let go with the ball at one
 * extreme (1) and reaches the other extreme one tick later, so it touches an extreme
 * on every whole tick: exactly when a bell rings.
 */
export const swingAt = (tick: number) => Math.cos(Math.PI * tick);

/** How far a bell swings (radians) when the ball strikes it at `speed` units per tick. */
export const kickOf = (speed: number) => Math.min(0.5, 0.12 + 0.038 * Math.abs(speed));

/** Seconds of screen time for one tick of the idle loop. */
export const TICK_SECONDS = 0.85;

/** The idle loop, in seconds: hold the ball, let it roll, rest at the stop, take it away. */
export const TOUR = {
  hold: 1.3,
  /** The catch drops this long before the ball is let go, so the way is clear. */
  lead: 0.22,
  roll: tickAt(STOP) * TICK_SECONDS,
  rest: 1.5,
  away: 0.7,
} as const;

export const TOUR_SECONDS = TOUR.hold + TOUR.roll + TOUR.rest + TOUR.away;

export interface TourFrame {
  /** Where the ball is, in ramp units. */
  distance: number;
  /** Ticks since the release (negative while the ball is still held). */
  tick: number;
  /** Whether the release catch is up, holding the ball. */
  held: boolean;
  /** Whether the ball is on the ramp (it is lifted away before the next round). */
  present: boolean;
}

/** The idle loop as a pure function of time. */
export function tourAt(seconds: number): TourFrame {
  const at = ((seconds % TOUR_SECONDS) + TOUR_SECONDS) % TOUR_SECONDS;
  const tick = (at - TOUR.hold) / TICK_SECONDS;
  return {
    distance: Math.min(STOP, distanceAt(Math.max(0, tick))),
    tick,
    held: at < TOUR.hold - TOUR.lead,
    present: at < TOUR.hold + TOUR.roll + TOUR.rest,
  };
}

/** The moment in the idle loop at which the ball is lifted away, to restart from any state. */
export const TOUR_AWAY_AT = TOUR.hold + TOUR.roll + TOUR.rest;
