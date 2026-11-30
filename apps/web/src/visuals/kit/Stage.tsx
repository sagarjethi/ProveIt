import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cameraAt, type CameraOptions, type CameraShot, type Vec3 } from "./camera";
import { usePlayerTime } from "./hooks";
import { PALETTE } from "./palette";
import type { Player } from "./player";
import styles from "./Stage.module.css";

export interface StageProps {
  /** Text alternative for the whole scene, read by screen readers. */
  readonly label: string;
  /** Initial camera. A `CameraRig` or `FreeCamera` inside the stage takes over from here. */
  readonly camera?: { readonly position: Vec3; readonly fov?: number };
  /** DOM drawn on top of the canvas (readouts, hints). Pointer events pass through unless a child opts in. */
  readonly overlay?: ReactNode;
  readonly children: ReactNode;
}

/**
 * The 3D stage every scene renders into: one canvas with shared lighting, the page's
 * ground colour, capped pixel ratio and on-demand rendering (the GPU rests when
 * nothing changes). Scenes call `invalidate()` or use `Redraw` to request frames.
 */
export function Stage({ label, camera, overlay, children }: StageProps) {
  return (
    <div className={styles.stage}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [...(camera?.position ?? [0, 0, 10])], fov: camera?.fov ?? 35, near: 0.1, far: 2000 }}
        role="img"
        aria-label={label}
      >
        <color attach="background" args={[PALETTE.ground]} />
        <ambientLight intensity={1.1} />
        <directionalLight position={[6, 10, 8]} intensity={2.2} />
        <directionalLight position={[-8, 4, -6]} intensity={0.6} />
        {children}
      </Canvas>
      {overlay ? <div className={styles.overlay}>{overlay}</div> : null}
    </div>
  );
}

/** Requests a new frame whenever the player's state changes. Put one inside every Explain scene's stage. */
export function PlayerRedraw({ player }: { readonly player: Player }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => player.subscribe(() => invalidate()), [player, invalidate]);
  return null;
}

/** Requests a new frame whenever any of `deps` changes. For sandboxes driven by React state. */
export function Redraw({ deps }: { readonly deps: readonly unknown[] }) {
  const invalidate = useThree((s) => s.invalidate);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller's deps are the trigger
  useEffect(() => invalidate(), [invalidate, ...deps]);
  return null;
}

/** Scenes are framed for a 16:10 stage. On a narrower stage the camera backs away so the sides are not cropped. */
const DESIGN_ASPECT = 1.6;
const fitFactor = (width: number, height: number) => (height > 0 ? Math.max(1, DESIGN_ASPECT / (width / height)) : 1);

export interface CameraRigProps {
  readonly player: Player;
  readonly shots: readonly CameraShot[];
  /** Cut between shots instead of flying (reduced motion). */
  readonly cut?: boolean;
}

/** Scripted camera for Explain: its pose is a pure function of the player's time. */
export function CameraRig({ player, shots, cut = false }: CameraRigProps) {
  const time = usePlayerTime(player);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const fit = useThree((s) => fitFactor(s.size.width, s.size.height));
  useLayoutEffect(() => {
    const options: CameraOptions = { cut };
    const { position, target } = cameraAt(shots, time, options);
    camera.position.set(
      target[0] + (position[0] - target[0]) * fit,
      target[1] + (position[1] - target[1]) * fit,
      target[2] + (position[2] - target[2]) * fit,
    );
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, shots, time, cut, fit]);
  return null;
}

export interface FreeCameraProps {
  readonly target?: Vec3;
  readonly minDistance?: number;
  readonly maxDistance?: number;
  /** Keep the camera above the floor by default. */
  readonly maxPolarAngle?: number;
  readonly enabled?: boolean;
}

/** Viewer-controlled orbit camera for Explore and Break it. Drag to orbit, scroll or pinch to zoom. */
export function FreeCamera({
  target = [0, 0, 0],
  minDistance = 2,
  maxDistance = 200,
  maxPolarAngle = Math.PI / 2,
  enabled = true,
}: FreeCameraProps) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const fit = useThree((s) => fitFactor(s.size.width, s.size.height));
  const applied = useRef(1);
  // Back the camera away when the stage is narrower than the scene was framed for,
  // keeping whatever orbit the viewer has chosen.
  useLayoutEffect(() => {
    const scale = fit / applied.current;
    applied.current = fit;
    if (scale === 1) return;
    camera.position.set(
      target[0] + (camera.position.x - target[0]) * scale,
      target[1] + (camera.position.y - target[1]) * scale,
      target[2] + (camera.position.z - target[2]) * scale,
    );
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- target is a fresh tuple each render; its values are stable
  }, [camera, invalidate, fit]);
  return (
    <OrbitControls
      makeDefault
      enabled={enabled}
      enablePan={false}
      enableDamping
      dampingFactor={0.12}
      target={[...target]}
      minDistance={minDistance}
      maxDistance={maxDistance * fit}
      maxPolarAngle={maxPolarAngle}
    />
  );
}
