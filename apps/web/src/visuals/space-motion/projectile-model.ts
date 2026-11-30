/**
 * Projectile under constant gravity, in exact closed form, plus a numerically
 * integrated linear-drag variant used to show what breaks the claim's assumption.
 * Pure: no rendering, no randomness, no clocks.
 */

export interface Launch {
  /** Launch speed in m/s. */
  readonly speed: number;
  /** Launch angle above the horizontal, in radians. */
  readonly angle: number;
  /** Mass in kg. */
  readonly mass: number;
  /** Gravitational acceleration in m/s^2 (positive, pointing down). */
  readonly gravity: number;
}

export interface FlightState {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

export interface Energy {
  /** Motion energy, m v^2 / 2. */
  readonly kinetic: number;
  /** Height energy, m g y. */
  readonly potential: number;
  readonly total: number;
}

export interface FlightSample extends FlightState, Energy {}

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Time until the ball is back at launch height. */
export function flightTime(launch: Launch): number {
  return (2 * launch.speed * Math.sin(launch.angle)) / launch.gravity;
}

/** Horizontal distance covered when the ball lands. */
export function flightRange(launch: Launch): number {
  return launch.speed * Math.cos(launch.angle) * flightTime(launch);
}

/** Greatest height reached. */
export function apexHeight(launch: Launch): number {
  const vy = launch.speed * Math.sin(launch.angle);
  return (vy * vy) / (2 * launch.gravity);
}

export function stateAt(launch: Launch, t: number): FlightState {
  const vx = launch.speed * Math.cos(launch.angle);
  const vy0 = launch.speed * Math.sin(launch.angle);
  return {
    t,
    x: vx * t,
    // Factored form: exactly zero at t = 0 and cancels cleanly at the flight time.
    y: t * (vy0 - (launch.gravity * t) / 2),
    vx,
    vy: vy0 - launch.gravity * t,
  };
}

export function energyOf(launch: Launch, state: Pick<FlightState, "y" | "vx" | "vy">): Energy {
  const kinetic = (launch.mass * (state.vx * state.vx + state.vy * state.vy)) / 2;
  const potential = launch.mass * launch.gravity * state.y;
  return { kinetic, potential, total: kinetic + potential };
}

export function energyAt(launch: Launch, t: number): Energy {
  return energyOf(launch, stateAt(launch, t));
}

/** State and energy at a fraction (0 to 1) of the flight. */
export function sampleAtFraction(launch: Launch, fraction: number): FlightSample {
  const state = stateAt(launch, fraction * flightTime(launch));
  return { ...state, ...energyOf(launch, state) };
}

/** True when two totals agree within a relative tolerance. */
export function sameTotal(a: number, b: number, relativeTolerance = 1e-9): boolean {
  return Math.abs(a - b) <= relativeTolerance * Math.max(Math.abs(a), Math.abs(b));
}

export interface DragOptions {
  /** Linear drag coefficient per unit mass, in 1/s: a = -g yhat - k v. */
  readonly k: number;
  /** Number of fixed steps across the drag-free flight time. */
  readonly steps?: number;
}

/**
 * Flight with linear air drag, integrated with a fixed step until the ball lands.
 * Velocity uses the exact one-step solution of dv/dt = -g yhat - k v and position
 * the trapezoid rule, so with k = 0 the energy is conserved and with k > 0 it only falls.
 * Deterministic: the same inputs always return the same samples.
 */
export function simulateDrag(launch: Launch, options: DragOptions): readonly FlightSample[] {
  const { k } = options;
  const steps = Math.max(1, Math.floor(options.steps ?? 1000));
  const dt = flightTime(launch) / steps;
  const g = launch.gravity;
  const decay = Math.exp(-k * dt);
  const withEnergy = (s: FlightState): FlightSample => ({ ...s, ...energyOf(launch, s) });

  let state: FlightState = stateAt(launch, 0);
  const samples: FlightSample[] = [withEnergy(state)];
  // Drag only shortens the flight, so the drag-free step count is a hard upper bound.
  for (let i = 0; i < steps; i++) {
    const vx = state.vx * decay;
    const vy = k > 0 ? (state.vy + g / k) * decay - g / k : state.vy - g * dt;
    const next: FlightState = {
      t: state.t + dt,
      x: state.x + ((state.vx + vx) / 2) * dt,
      y: state.y + ((state.vy + vy) / 2) * dt,
      vx,
      vy,
    };
    if (next.y < 0 && i > 0) {
      // Landed inside this step: cut the step at ground level.
      const f = state.y / (state.y - next.y);
      samples.push(
        withEnergy({
          t: state.t + f * dt,
          x: state.x + (next.x - state.x) * f,
          y: 0,
          vx: state.vx + (vx - state.vx) * f,
          vy: state.vy + (vy - state.vy) * f,
        }),
      );
      return samples;
    }
    state = next;
    samples.push(withEnergy(state));
  }
  return samples;
}

/** The sample at a fraction (0 to 1) of a sampled flight, linearly interpolated. */
export function sampleOfSeries(samples: readonly FlightSample[], fraction: number): FlightSample {
  const first = samples[0];
  if (!first) throw new Error("A sampled flight needs at least one sample.");
  const position = Math.min(1, Math.max(0, fraction)) * (samples.length - 1);
  const index = Math.min(samples.length - 1, Math.floor(position));
  const a = samples[index] ?? first;
  const b = samples[index + 1] ?? a;
  const f = position - index;
  const mix = (p: number, q: number) => p + (q - p) * f;
  return {
    t: mix(a.t, b.t),
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    vx: mix(a.vx, b.vx),
    vy: mix(a.vy, b.vy),
    kinetic: mix(a.kinetic, b.kinetic),
    potential: mix(a.potential, b.potential),
    total: mix(a.total, b.total),
  };
}
