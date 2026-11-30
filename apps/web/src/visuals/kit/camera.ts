import { ease, lerp } from "./timeline";

export type Vec3 = readonly [number, number, number];

/** A camera keyframe. Between two shots the camera swings around the target; repeat a shot to hold. */
export interface CameraShot {
  /** Timeline time in seconds. */
  readonly at: number;
  readonly position: Vec3;
  readonly target: Vec3;
  /**
   * How much this shot depends on the stage being wide: 1 (default) for a shot framed
   * for a 16:10 stage, 0 for a tall or square subject that fits a narrow stage as it is.
   * On a narrower stage the camera backs away in proportion.
   */
  readonly wide?: number;
}

export interface CameraPose {
  readonly position: Vec3;
  readonly target: Vec3;
  readonly wide: number;
}

export interface CameraOptions {
  /** Replace moves with cuts at the midpoint of each move (reduced motion). */
  readonly cut?: boolean;
}

/**
 * Camera pose at time `t`. Pure, so scrubbing reproduces the same framing every time.
 * Interpolation is spherical around the (interpolated) target, which makes a swing from
 * a side view to a front view travel on an arc instead of cutting through the subject.
 */
export function cameraAt(shots: readonly CameraShot[], t: number, options: CameraOptions = {}): CameraPose {
  const first = shots[0];
  if (!first) throw new Error("A camera path needs at least one shot.");
  for (let i = 1; i < shots.length; i++) {
    if ((shots[i] as CameraShot).at < (shots[i - 1] as CameraShot).at) {
      throw new Error("Camera shots must be ordered by time.");
    }
  }
  if (t <= first.at) return { position: first.position, target: first.target, wide: first.wide ?? 1 };
  const last = shots[shots.length - 1] as CameraShot;
  if (t >= last.at) return { position: last.position, target: last.target, wide: last.wide ?? 1 };

  let i = 0;
  while (t >= (shots[i + 1] as CameraShot).at) i++;
  const a = shots[i] as CameraShot;
  const b = shots[i + 1] as CameraShot;
  const linear = (t - a.at) / (b.at - a.at);
  const k = options.cut ? (linear < 0.5 ? 0 : 1) : ease.inOut(linear);

  const target: Vec3 = [
    lerp(a.target[0], b.target[0], k),
    lerp(a.target[1], b.target[1], k),
    lerp(a.target[2], b.target[2], k),
  ];
  const sa = toSpherical(a.position, a.target);
  const sb = toSpherical(b.position, b.target);
  // Take the short way round in azimuth.
  let dAzimuth = sb.azimuth - sa.azimuth;
  if (dAzimuth > Math.PI) dAzimuth -= 2 * Math.PI;
  if (dAzimuth < -Math.PI) dAzimuth += 2 * Math.PI;
  const radius = lerp(sa.radius, sb.radius, k);
  const polar = lerp(sa.polar, sb.polar, k);
  const azimuth = sa.azimuth + dAzimuth * k;
  const position: Vec3 = [
    target[0] + radius * Math.sin(polar) * Math.sin(azimuth),
    target[1] + radius * Math.cos(polar),
    target[2] + radius * Math.sin(polar) * Math.cos(azimuth),
  ];
  return { position, target, wide: lerp(a.wide ?? 1, b.wide ?? 1, k) };
}

function toSpherical(position: Vec3, target: Vec3) {
  const x = position[0] - target[0];
  const y = position[1] - target[1];
  const z = position[2] - target[2];
  const radius = Math.hypot(x, y, z);
  return {
    radius,
    polar: radius === 0 ? 0 : Math.acos(Math.min(1, Math.max(-1, y / radius))),
    azimuth: Math.atan2(x, z),
  };
}
