import { Line } from "@react-three/drei";
import { useMemo, useState } from "react";
import {
  ActionButton,
  beatAt,
  beatProgress,
  BreakItHud,
  CameraRig,
  ease,
  findBeat,
  FreeCamera,
  Label,
  PALETTE,
  PlayerRedraw,
  ramp,
  Readout,
  Redraw,
  Sandbox,
  Slider,
  Stage,
  Toggle,
  useCaseCounter,
  usePlayerTime,
  type BreakItProps,
  type CameraShot,
  type ExplainProps,
  type PaletteName,
  type Timeline,
  type Vec3,
  type VisualModule,
} from "../kit";
import {
  apexHeight,
  degToRad,
  energyAt,
  flightRange,
  flightTime,
  sameTotal,
  sampleAtFraction,
  sampleOfSeries,
  simulateDrag,
  stateAt,
  type FlightSample,
  type Launch,
} from "./projectile-model";
import { ProjectileGame } from "./projectile-game";

type Point = [number, number, number];

/** World-unit box the flight is scaled into. */
const FIT_WIDTH = 12;
const FIT_HEIGHT = 6;
/** Left end of the flight path in world units; the path runs from here to PATH_X + FIT_WIDTH. */
const PATH_X = -7;
const BALL_RADIUS = 0.18;
/** Fixed height of a full energy column: bar heights are normalised by the launch total. */
const COLUMN_HEIGHT = 4;
const COLUMN_X = 7;
const BAR_WIDTH = 0.7;
const PATH_SEGMENTS = 64;

function metresToWorld(launch: Launch): number {
  return Math.min(FIT_WIDTH / flightRange(launch), FIT_HEIGHT / apexHeight(launch));
}

/** The drag-free path from launch to `fraction` of the flight, in world units. */
function pathPoints(launch: Launch, scale: number, fraction: number, z = 0): Point[] {
  const T = flightTime(launch);
  const count = Math.max(1, Math.ceil(PATH_SEGMENTS * fraction));
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const s = stateAt(launch, (fraction * T * i) / count);
    points.push([PATH_X + s.x * scale, BALL_RADIUS + s.y * scale, z]);
  }
  return points;
}

function Ground() {
  return (
    <mesh position={[0.5, -0.04, 0]}>
      <boxGeometry args={[18, 0.08, 6]} />
      <meshStandardMaterial color={PALETTE.slate} transparent opacity={0.35} />
    </mesh>
  );
}

function Launcher({ angle }: { readonly angle: number }) {
  return (
    <group position={[PATH_X, BALL_RADIUS, 0]} rotation={[0, 0, angle]}>
      <mesh position={[-0.35, 0, 0]}>
        <boxGeometry args={[0.8, 0.3, 0.3]} />
        <meshStandardMaterial color={PALETTE.slate} />
      </mesh>
    </group>
  );
}

function Ball({ position, radius = BALL_RADIUS }: { readonly position: Vec3; readonly radius?: number }) {
  return (
    <mesh position={[...position]}>
      <sphereGeometry args={[radius, 24, 16]} />
      <meshStandardMaterial color={PALETTE.yellow} />
    </mesh>
  );
}

interface BarProps {
  readonly x: number;
  /** Bottom of the bar. */
  readonly y: number;
  readonly z?: number;
  readonly height: number;
  readonly width?: number;
  readonly color: PaletteName;
}

function Bar({ x, y, z = 0, height, width = BAR_WIDTH, color }: BarProps) {
  if (height <= 1e-4) return null;
  return (
    <mesh position={[x, y + height / 2, z]}>
      <boxGeometry args={[width, height, width]} />
      <meshStandardMaterial color={PALETTE[color]} />
    </mesh>
  );
}

interface EnergyColumnProps {
  /** Bar heights in world units. */
  readonly motion: number;
  readonly height: number;
  /** World height of the launch total: where the dashed line sits. */
  readonly totalHeight: number;
  /** 0 = two bars side by side, 1 = one stacked column. */
  readonly stacked: number;
  /** Opacity of the dashed total line and its label. */
  readonly line: number;
}

/** The orange motion bar and the sky blue height bar, labelled, side by side or stacked. */
function EnergyColumn({ motion, height, totalHeight, stacked, line }: EnergyColumnProps) {
  const spread = (1 - stacked) * 0.6;
  const motionX = COLUMN_X - spread;
  const heightX = COLUMN_X + spread;
  const heightBase = stacked * motion;
  const half = BAR_WIDTH / 2 + 0.25;
  return (
    <group>
      <Bar x={motionX} y={0} height={motion} color="orange" />
      <Bar x={heightX} y={heightBase} height={height} color="skyBlue" />
      <Label position={[motionX - half, Math.max(0.25, motion / 2), 0]} size={0.34} color="orange" anchorX="right">
        motion
      </Label>
      <Label position={[heightX + half, Math.max(0.25, heightBase + height / 2), 0]} size={0.34} color="skyBlue" anchorX="left">
        height
      </Label>
      {line > 0 ? (
        <Line
          points={[
            [COLUMN_X - 1.3, totalHeight, 0],
            [COLUMN_X + 1.3, totalHeight, 0],
          ]}
          color={PALETTE.chalk}
          lineWidth={2}
          dashed
          dashSize={0.18}
          gapSize={0.12}
          transparent
          opacity={line}
        />
      ) : null}
      <Label position={[COLUMN_X, totalHeight + 0.4, 0]} size={0.34} opacity={line}>
        total
      </Label>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Explain
// ---------------------------------------------------------------------------

const STORY: Launch = { speed: 20, angle: degToRad(55), mass: 1, gravity: 9.8 };
const STORY_SCALE = metresToWorld(STORY);
const STORY_TOTAL = energyAt(STORY, 0).total;

const FAN_COUNT = 10;
const FAN: readonly Launch[] = Array.from({ length: FAN_COUNT }, (_, i) => ({
  speed: 16 + i * 0.6,
  angle: degToRad(15 + i * 7),
  mass: 1,
  gravity: 9.8,
}));
const FAN_SCALE = Math.min(
  FIT_WIDTH / Math.max(...FAN.map(flightRange)),
  FIT_HEIGHT / Math.max(...FAN.map(apexHeight)),
);
const FAN_MAX_TOTAL = Math.max(...FAN.map((launch) => energyAt(launch, 0).total));
const FAN_COLUMN_HEIGHT = 1.8;
const FAN_COLUMN_Z = 2.2;

const LOOK: Vec3 = [0.5, 2.3, 0];

function buildShots(timeline: Timeline): CameraShot[] {
  const at = (id: string) => findBeat(timeline, id);
  const bars = at("bars");
  const stack = at("stack");
  const scrub = at("scrub");
  const fan = at("fan");
  return [
    { at: 0, position: [0.5, 3, 19], target: LOOK },
    { at: bars.start, position: [0.5, 3, 19], target: LOOK },
    { at: bars.start + bars.duration * 0.3, position: [3.5, 3.4, 18], target: [1.5, 2.3, 0] },
    { at: stack.start, position: [3.5, 3.4, 18], target: [1.5, 2.3, 0] },
    { at: stack.start + stack.duration * 0.35, position: [3.5, 3.2, 18], target: [3.5, 2.3, 0] },
    { at: scrub.start, position: [3.5, 3.2, 18], target: [3.5, 2.3, 0] },
    { at: scrub.start + scrub.duration * 0.25, position: [2.5, 3.2, 18], target: [1.5, 2.3, 0] },
    { at: fan.start, position: [2.5, 3.2, 18], target: [1.5, 2.3, 0] },
    { at: fan.start + fan.duration * 0.3, position: [-1, 6, 20], target: [-1, 2.4, 0.6] },
  ];
}

/** Fraction of the flight shown at each point of the story. Pure in the timeline time. */
function storyFraction(timeline: Timeline, t: number): number {
  const { beat, progress } = beatAt(timeline, t);
  switch (beat.id) {
    case "launch":
      return ramp(progress, 0.1, 0.95);
    case "bars":
      return ramp(progress, 0.15, 0.95);
    case "stack":
      return ramp(progress, 0.05, 0.95);
    case "scrub":
      // Forward through the whole flight, then backward to a quarter of it.
      return progress < 0.55 ? progress / 0.55 : 1 - ((progress - 0.55) / 0.45) * 0.75;
    default:
      return 1;
  }
}

function FanScene({ progress }: { readonly progress: number }) {
  const fraction = ramp(progress, 0.08, 0.92);
  const appear = ease.inOut(ramp(progress, 0, 0.12));
  return (
    <group>
      {FAN.map((launch, i) => {
        const sample = sampleAtFraction(launch, fraction);
        const unit = (FAN_COLUMN_HEIGHT * appear) / FAN_MAX_TOTAL;
        const x = PATH_X + 0.6 + i * 1.2;
        const top = sample.total * unit;
        return (
          <group key={i}>
            <Line points={pathPoints(launch, FAN_SCALE, 1)} color={PALETTE.slate} lineWidth={1} />
            <Line points={pathPoints(launch, FAN_SCALE, Math.max(fraction, 0.001))} color={PALETTE.chalk} lineWidth={2} />
            <Ball
              position={[PATH_X + sample.x * FAN_SCALE, BALL_RADIUS + sample.y * FAN_SCALE, 0]}
              radius={BALL_RADIUS * 0.7}
            />
            <Bar x={x} y={0} z={FAN_COLUMN_Z} width={0.45} height={sample.kinetic * unit} color="orange" />
            <Bar x={x} y={sample.kinetic * unit} z={FAN_COLUMN_Z} width={0.45} height={sample.potential * unit} color="skyBlue" />
            <Line
              points={[
                [x - 0.45, top, FAN_COLUMN_Z],
                [x + 0.45, top, FAN_COLUMN_Z],
              ]}
              color={PALETTE.chalk}
              lineWidth={2}
              dashed
              dashSize={0.1}
              gapSize={0.07}
            />
          </group>
        );
      })}
      <Label position={[PATH_X - 0.3, FAN_COLUMN_HEIGHT * 0.5, FAN_COLUMN_Z]} size={0.32} opacity={appear} anchorX="right">
        total
      </Label>
    </group>
  );
}

function Explain({ player, reducedMotion }: ExplainProps) {
  const t = usePlayerTime(player);
  const timeline = player.getState().timeline;
  const shots = useMemo(() => buildShots(timeline), [timeline]);

  const beatId = beatAt(timeline, t).beat.id;
  const pBars = beatProgress(timeline, t, "bars");
  const pStack = beatProgress(timeline, t, "stack");
  const pFan = beatProgress(timeline, t, "fan");
  const inFan = beatId === "fan";

  const fraction = storyFraction(timeline, t);
  const sample = sampleAtFraction(STORY, fraction);
  const grow = ease.inOut(ramp(pBars, 0, 0.15));
  const unit = (COLUMN_HEIGHT * grow) / STORY_TOTAL;
  const showBars = !inFan && beatId !== "launch";

  return (
    <>
      <PlayerRedraw player={player} />
      <CameraRig player={player} shots={shots} cut={reducedMotion} />
      <Ground />
      <Launcher angle={inFan ? degToRad(45) : STORY.angle} />
      {inFan ? (
        <FanScene progress={pFan} />
      ) : (
        <group>
          {beatId !== "launch" ? <Line points={pathPoints(STORY, STORY_SCALE, 1)} color={PALETTE.slate} lineWidth={1} /> : null}
          {fraction > 0 ? <Line points={pathPoints(STORY, STORY_SCALE, fraction)} color={PALETTE.chalk} lineWidth={2.5} /> : null}
          <Ball position={[PATH_X + sample.x * STORY_SCALE, BALL_RADIUS + sample.y * STORY_SCALE, 0]} />
        </group>
      )}
      {showBars ? (
        <EnergyColumn
          motion={sample.kinetic * unit}
          height={sample.potential * unit}
          totalHeight={COLUMN_HEIGHT}
          stacked={ease.inOut(ramp(pStack, 0.05, 0.45))}
          line={ramp(pStack, 0.45, 0.6)}
        />
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Explore and Break it
// ---------------------------------------------------------------------------

/** Drag coefficient per unit mass (1/s) used when "Air drag" is on. */
const DRAG_K = 0.25;
const DRAG_STEPS = 1500;
const DRAG_LINE = "With air drag the total sinks. The claim assumes gravity is the only force.";

interface Settings {
  readonly speed: number;
  readonly angleDeg: number;
  readonly mass: number;
  readonly gravity: number;
  /** Moment of the flight, 0 at launch to 1 at landing. */
  readonly moment: number;
}

const DEFAULTS: Settings = { speed: 20, angleDeg: 50, mass: 1, gravity: 9.8, moment: 0.3 };

const RANGES = {
  speed: { min: 5, max: 40, step: 0.5 },
  angleDeg: { min: 5, max: 85, step: 1 },
  mass: { min: 0.5, max: 10, step: 0.5 },
  gravity: { min: 1.6, max: 24.8, step: 0.1 },
} as const;

function toLaunch(settings: Settings): Launch {
  return { speed: settings.speed, angle: degToRad(settings.angleDeg), mass: settings.mass, gravity: settings.gravity };
}

function randomSettings(): Settings {
  const pick = (range: { readonly min: number; readonly max: number; readonly step: number }) => {
    const slots = Math.round((range.max - range.min) / range.step);
    return Number((range.min + Math.floor(Math.random() * (slots + 1)) * range.step).toFixed(2));
  };
  return {
    speed: pick(RANGES.speed),
    angleDeg: pick(RANGES.angleDeg),
    mass: pick(RANGES.mass),
    gravity: pick(RANGES.gravity),
    moment: Math.round(Math.random() * 100) / 100,
  };
}

function joules(value: number): string {
  return `${value.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} J`;
}

interface FlightSceneProps {
  readonly launch: Launch;
  /** The ball's state at the chosen moment. */
  readonly sample: FlightSample;
  /** Sampled path when drag is on; the drag-free parabola is drawn as a ghost behind it. */
  readonly dragPath: readonly FlightSample[] | null;
}

function FlightScene({ launch, sample, dragPath }: FlightSceneProps) {
  const scale = metresToWorld(launch);
  const unit = COLUMN_HEIGHT / energyAt(launch, 0).total;
  const toWorld = (s: { readonly x: number; readonly y: number }): Point => [
    PATH_X + s.x * scale,
    BALL_RADIUS + s.y * scale,
    0,
  ];
  const ideal = pathPoints(launch, scale, 1);
  return (
    <>
      <Ground />
      <Launcher angle={launch.angle} />
      <Line points={ideal} color={dragPath ? PALETTE.slate : PALETTE.chalk} lineWidth={dragPath ? 1 : 2.5} />
      {dragPath && dragPath.length > 1 ? (
        <Line points={dragPath.filter((_, i) => i % 10 === 0 || i === dragPath.length - 1).map(toWorld)} color={PALETTE.chalk} lineWidth={2.5} />
      ) : null}
      <Ball position={toWorld(sample)} />
      <EnergyColumn
        motion={sample.kinetic * unit}
        height={Math.max(0, sample.potential) * unit}
        totalHeight={COLUMN_HEIGHT}
        stacked={1}
        line={1}
      />
    </>
  );
}

interface ProjectileSandboxProps {
  /** Break it adds the drag toggle, the random launch button and case counting. */
  readonly breakIt?: Pick<BreakItProps, "challenge" | "honesty">;
}

function ProjectileSandbox({ breakIt }: ProjectileSandboxProps) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [drag, setDrag] = useState(false);
  const counter = useCaseCounter();

  const launch = useMemo(() => toLaunch(settings), [settings]);
  const dragPath = useMemo(() => (drag ? simulateDrag(launch, { k: DRAG_K, steps: DRAG_STEPS }) : null), [drag, launch]);
  const sample = dragPath ? sampleOfSeries(dragPath, settings.moment) : sampleAtFraction(launch, settings.moment);
  const launchTotal = energyAt(launch, 0).total;

  const set = (patch: Partial<Settings>) => setSettings((current) => ({ ...current, ...patch }));

  /** Count one tried case. Drag is outside the claim's assumptions, so it is never a counterexample. */
  const recordCase = (next: Settings) => {
    if (!breakIt) return;
    if (drag) {
      counter.record(false);
      return;
    }
    const nextLaunch = toLaunch(next);
    const atMoment = sampleAtFraction(nextLaunch, next.moment).total;
    counter.record(!sameTotal(atMoment, energyAt(nextLaunch, 0).total, 1e-9));
  };

  const label = `A ball launched at ${settings.speed} metres per second and ${settings.angleDeg} degrees, shown ${Math.round(
    settings.moment * 100,
  )} percent of the way through its flight, beside a stacked column of motion energy and height energy${
    drag ? " with air drag switched on" : ""
  }.`;

  return (
    <Sandbox
      stage={
        <Stage label={label} camera={{ position: [0.75, 3.2, 21] }}>
          <FreeCamera target={[0.75, 2.6, 0]} minDistance={6} maxDistance={45} />
          <Redraw deps={[settings, drag]} />
          <FlightScene launch={launch} sample={sample} dragPath={dragPath} />
        </Stage>
      }
    >
      {breakIt ? <p>{breakIt.challenge.join(" ")}</p> : null}
      <Slider label="Speed" value={settings.speed} {...RANGES.speed} format={(v) => `${v} m/s`} onChange={(speed) => set({ speed })} />
      <Slider label="Angle" value={settings.angleDeg} {...RANGES.angleDeg} format={(v) => `${v}°`} onChange={(angleDeg) => set({ angleDeg })} />
      <Slider label="Mass" value={settings.mass} {...RANGES.mass} format={(v) => `${v} kg`} onChange={(mass) => set({ mass })} />
      <Slider label="Gravity" value={settings.gravity} {...RANGES.gravity} format={(v) => `${v.toFixed(1)} m/s²`} onChange={(gravity) => set({ gravity })} />
      <Slider
        label="Moment of flight"
        value={settings.moment}
        min={0}
        max={1}
        step={0.01}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(moment) => {
          const next = { ...settings, moment };
          setSettings(next);
          recordCase(next);
        }}
      />
      {breakIt ? (
        <>
          <Toggle label="Air drag" checked={drag} onChange={setDrag} />
          <ActionButton
            variant="primary"
            onClick={() => {
              const next = randomSettings();
              setSettings(next);
              recordCase(next);
            }}
          >
            Try a random launch
          </ActionButton>
        </>
      ) : null}
      <Readout label="Motion energy" value={joules(sample.kinetic)} />
      <Readout label="Height energy" value={joules(sample.potential)} />
      <Readout label={drag ? "Total now" : "Total"} value={joules(sample.total)} tone={drag ? "plain" : "invariant"} />
      {drag ? (
        <>
          <Readout label="Total at launch" value={joules(launchTotal)} />
          <p>{DRAG_LINE}</p>
        </>
      ) : null}
      {breakIt ? <BreakItHud counter={counter} honesty={breakIt.honesty} /> : null}
    </Sandbox>
  );
}

function Explore() {
  return <ProjectileSandbox />;
}

function BreakIt({ challenge, honesty }: BreakItProps) {
  return <ProjectileSandbox breakIt={{ challenge, honesty }} />;
}

const projectile: VisualModule = { Explain, Explore, BreakIt, Game: ProjectileGame };

export default projectile;
