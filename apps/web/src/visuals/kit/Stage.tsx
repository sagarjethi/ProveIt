import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { createContext, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cameraAt, type CameraOptions, type CameraShot, type Vec3 } from "./camera";
import { usePlayerTime } from "./hooks";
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
/** The viewer's own zoom on top of the scene's framing, shared with the cameras inside the stage. */
interface StageView {
  /** 1 is the scene's own framing; above 1 is closer. */
  readonly zoom: number;
  /** Changes when the viewer asks to reset the view. */
  readonly resetCount: number;
}

const StageViewContext = createContext<StageView>({ zoom: 1, resetCount: 0 });
const ZOOM_STEP = 1.25;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4;

export function Stage({ label, camera, overlay, children }: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<StageView>({ zoom: 1, resetCount: 0 });
  const zoomBy = (factor: number) =>
    setView((v) => ({ ...v, zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.zoom * factor)) }));
  const toggleFullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.();
  };

  return (
    <div className={styles.stage} ref={frame}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [...(camera?.position ?? [0, 0, 10])], fov: camera?.fov ?? 35, near: 0.1, far: 2000 }}
        gl={{ alpha: true, antialias: true }}
        role="img"
        aria-label={label}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[6, 10, 8]} intensity={2.2} />
        <directionalLight position={[-8, 4, -6]} intensity={0.6} />
        <StageViewContext value={view}>
          <Suspense fallback={null}>
            {children}
            <FrameWhenReady />
          </Suspense>
        </StageViewContext>
      </Canvas>
      {overlay ? <div className={styles.overlay}>{overlay}</div> : null}
      <div className={styles.viewControls} role="group" aria-label="View">
        <button type="button" onClick={() => zoomBy(ZOOM_STEP)} disabled={view.zoom >= ZOOM_MAX} aria-label="Zoom in" title="Zoom in">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 3.5v9M3.5 8h9" />
          </svg>
        </button>
        <button type="button" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={view.zoom <= ZOOM_MIN} aria-label="Zoom out" title="Zoom out">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.5 8h9" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setView((v) => ({ zoom: 1, resetCount: v.resetCount + 1 }))}
          aria-label="Reset the view"
          title="Reset the view"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.2 8a4.8 4.8 0 1 0 1.5-3.5M3 2.8v2.4h2.4" />
          </svg>
        </button>
        <button type="button" onClick={toggleFullScreen} aria-label="Full screen" title="Full screen">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" />
          </svg>
        </button>
      </div>
    </div>
  );
}

/** Requests one frame once the scene's suspended content (fonts, textures) has resolved. */
function FrameWhenReady() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  return null;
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
  const { zoom } = useContext(StageViewContext);
  const narrow = useThree((s) => fitFactor(s.size.width, s.size.height));
  useLayoutEffect(() => {
    const options: CameraOptions = { cut };
    const { position, target, wide } = cameraAt(shots, time, options);
    const fit = (1 + (narrow - 1) * wide) / zoom;
    camera.position.set(
      target[0] + (position[0] - target[0]) * fit,
      target[1] + (position[1] - target[1]) * fit,
      target[2] + (position[2] - target[2]) * fit,
    );
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, shots, time, cut, narrow, zoom]);
  return null;
}

export interface FreeCameraProps {
  readonly target?: Vec3;
  readonly minDistance?: number;
  readonly maxDistance?: number;
  /**
   * False fixes the viewing angle (zoom still works). Use it in games where the viewer
   * drags things in the scene, so a drag that misses its target does not spin the view.
   */
  readonly rotate?: boolean;
  /** False for a tall or square subject that fits a narrow stage without backing away. Default true. */
  readonly wide?: boolean;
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
  rotate = true,
  wide = true,
}: FreeCameraProps) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const view = useContext(StageViewContext);
  const fit = useThree((s) => (wide ? fitFactor(s.size.width, s.size.height) : 1));
  const controls = useRef<{ reset(): void } | null>(null);
  // Distance multiplier currently applied on top of the scene's own camera position.
  const applied = useRef(1);
  const lastReset = useRef(view.resetCount);
  // Back away on a narrow stage and follow the viewer's zoom, keeping whatever orbit they chose.
  useLayoutEffect(() => {
    if (lastReset.current !== view.resetCount) {
      lastReset.current = view.resetCount;
      controls.current?.reset();
      applied.current = 1;
    }
    const wanted = fit / view.zoom;
    const scale = wanted / applied.current;
    applied.current = wanted;
    if (scale !== 1) {
      camera.position.set(
        target[0] + (camera.position.x - target[0]) * scale,
        target[1] + (camera.position.y - target[1]) * scale,
        target[2] + (camera.position.z - target[2]) * scale,
      );
    }
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- target is a fresh tuple each render; its values are stable
  }, [camera, invalidate, fit, view.zoom, view.resetCount]);
  return (
    <OrbitControls
      ref={(instance) => {
        controls.current = instance;
      }}
      makeDefault
      enabled={enabled}
      enablePan={false}
      enableRotate={rotate}
      enableDamping
      dampingFactor={0.12}
      target={[...target]}
      minDistance={minDistance / ZOOM_MAX}
      maxDistance={(maxDistance * fit) / ZOOM_MIN}
      maxPolarAngle={maxPolarAngle}
    />
  );
}
