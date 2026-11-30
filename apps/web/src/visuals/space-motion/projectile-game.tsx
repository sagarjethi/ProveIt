import { Line } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { ActionButton, FreeCamera, GameHud, Label, PALETTE, Readout, Redraw, Sandbox, Slider, Stage, useReducedMotion, useRounds, type PaletteName } from "../kit";
import {
  ANGLE_RANGE,
  canReachHoopHeight,
  FINAL_LINE,
  flightEnd,
  hoopCrossing,
  hoopEnergy,
  joules,
  launchEnergy,
  launchFor,
  MAX_SHOTS,
  MAX_SPEED,
  MIN_STRENGTH,
  missLine,
  playbackRate,
  PREVIEW_SHARE,
  pullFromVector,
  pullOffset,
  roundAt,
  roundLine,
  scoreForShot,
  SLING_ROUNDS,
  type Pull,
  type SlingRound,
} from "./projectile-game-model";
import { energyOf, stateAt, type Launch } from "./projectile-model";

type Point = [number, number, number];
type Phase = "aim" | "flying" | "done";

/** World x of the ball at rest in the slingshot. Its rest height is world y = 0. */
const LAUNCH_X = -5.2;
/** World units of ground to the right of the launcher; each round's span is scaled into it. */
const FIELD_WIDTH = 10.4;
const BALL_RADIUS = 0.26;
const GROUND_Y = -BALL_RADIUS;
/** Radius of the invisible sphere that catches the pointer around the ball. */
const GRAB_RADIUS = 0.85;
const POST_Z = 0.42;
const POST_TOP = 0.3;
const COLUMN_X = 6.7;
const COLUMN_MAX = 6;
const BAR_WIDTH = 0.7;
const PATH_SEGMENTS = 64;
/** Real seconds the burst at the hoop lasts. */
const BURST_SECONDS = 0.6;
const MAX_ENERGY = (MAX_SPEED * MAX_SPEED) / 2;
const REST: Pull = { strength: 0, angleDeg: 45 };

const BURST_DIRECTIONS: readonly Point[] = Array.from({ length: 10 }, (_, i): Point => {
  const turn = (i / 10) * Math.PI * 2;
  return [i % 2 === 0 ? 0.35 : -0.35, Math.cos(turn), Math.sin(turn)];
});

function scaleOf(round: SlingRound): number {
  return FIELD_WIDTH / round.span;
}

function toWorld(round: SlingRound, x: number, y: number): Point {
  const scale = scaleOf(round);
  return [LAUNCH_X + x * scale, y * scale, 0];
}

/** The flight path from `from` to `to` seconds after launch, in world units. */
function pathPoints(round: SlingRound, launch: Launch, from: number, to: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= PATH_SEGMENTS; i++) {
    const s = stateAt(launch, from + ((to - from) * i) / PATH_SEGMENTS);
    points.push(toWorld(round, s.x, s.y));
  }
  return points;
}

function Ground() {
  const left = LAUNCH_X - 0.7;
  const right = LAUNCH_X + FIELD_WIDTH + 0.4;
  return (
    <mesh position={[(left + right) / 2, GROUND_Y - 0.05, 0]}>
      <boxGeometry args={[right - left, 0.1, 3]} />
      <meshStandardMaterial color={PALETTE.slate} transparent opacity={0.4} />
    </mesh>
  );
}

/** The two posts of the slingshot and the elastic band running from them around the ball. */
function Slingshot({ ball, stretched }: { readonly ball: Point; readonly stretched: boolean }) {
  const postHeight = POST_TOP - GROUND_Y;
  return (
    <group>
      {[-POST_Z, POST_Z].map((z) => (
        <mesh key={z} position={[LAUNCH_X, GROUND_Y + postHeight / 2, z]}>
          <boxGeometry args={[0.12, postHeight, 0.12]} />
          <meshStandardMaterial color={PALETTE.chalk} />
        </mesh>
      ))}
      <Line
        points={
          stretched
            ? [[LAUNCH_X, POST_TOP, -POST_Z], ball, [LAUNCH_X, POST_TOP, POST_Z]]
            : [
                [LAUNCH_X, POST_TOP, -POST_Z],
                [LAUNCH_X, POST_TOP, POST_Z],
              ]
        }
        color={PALETTE.vermilion}
        lineWidth={stretched ? 3.5 : 2.5}
      />
    </group>
  );
}

/** An arrow from the rest place along the launch direction; longer for a stronger pull. */
function AimArrow({ pull }: { readonly pull: Pull }) {
  const angle = (pull.angleDeg * Math.PI) / 180;
  const length = 0.5 + pull.strength * 1.1;
  const tip: Point = [LAUNCH_X + Math.cos(angle) * length, Math.sin(angle) * length, 0];
  return (
    <group>
      <Line points={[[LAUNCH_X, 0, 0], tip]} color={PALETTE.yellow} lineWidth={3} />
      <mesh position={tip} rotation={[0, 0, angle - Math.PI / 2]}>
        <coneGeometry args={[0.14, 0.36, 16]} />
        <meshStandardMaterial color={PALETTE.yellow} />
      </mesh>
    </group>
  );
}

interface HoopProps {
  readonly centre: Point;
  readonly radius: number;
  readonly lit: boolean;
  /** 0 to 1 through the burst, or undefined when there is none. */
  readonly burst: number | undefined;
}

/** A ring on a post, facing along the flight so the ball passes through it. */
function HoopRing({ centre, radius, lit, burst }: HoopProps) {
  const [x, y] = centre;
  const postHeight = Math.max(0.01, y - radius - GROUND_Y);
  const swell = burst === undefined ? 1 : 1 + 0.25 * Math.sin(Math.PI * burst);
  return (
    <group>
      <mesh position={[x, GROUND_Y + postHeight / 2, 0]}>
        <boxGeometry args={[0.1, postHeight, 0.1]} />
        <meshStandardMaterial color={PALETTE.slate} />
      </mesh>
      <mesh position={centre} rotation={[0, Math.PI / 2, 0]} scale={swell}>
        <torusGeometry args={[radius, lit ? 0.11 : 0.07, 12, 48]} />
        <meshStandardMaterial color={lit ? PALETTE.bluishGreen : PALETTE.chalk} emissive={lit ? PALETTE.bluishGreen : "#000000"} emissiveIntensity={0.6} />
      </mesh>
      {burst === undefined
        ? null
        : BURST_DIRECTIONS.map((direction, index) => {
            const reach = radius * (0.4 + 1.8 * burst);
            return (
              <mesh
                key={index}
                position={[x + direction[0] * reach, y + direction[1] * reach, direction[2] * reach]}
                scale={Math.max(0.01, 1 - burst)}
              >
                <sphereGeometry args={[0.13, 12, 8]} />
                <meshStandardMaterial color={index % 2 === 0 ? PALETTE.yellow : PALETTE.bluishGreen} />
              </mesh>
            );
          })}
      {lit ? (
        <Label position={[x, y + radius + 0.5, 0]} size={0.38} color="bluishGreen">
          through
        </Label>
      ) : null}
    </group>
  );
}

function Bar({ y, height, color }: { readonly y: number; readonly height: number; readonly color: PaletteName }) {
  if (height <= 1e-4) return null;
  return (
    <mesh position={[COLUMN_X, GROUND_Y + y + height / 2, 0]}>
      <boxGeometry args={[BAR_WIDTH, height, BAR_WIDTH]} />
      <meshStandardMaterial color={PALETTE[color]} />
    </mesh>
  );
}

interface EnergyColumnProps {
  readonly round: SlingRound;
  readonly kinetic: number;
  readonly potential: number;
}

/** Motion energy (orange) with height energy (sky blue) stacked on it, and the line the hoop's height costs. */
function EnergyColumn({ round, kinetic, potential }: EnergyColumnProps) {
  const needed = hoopEnergy(round);
  const total = kinetic + potential;
  // One fixed scale per round, shrunk only when the bar would outgrow the column.
  const full = Math.max(Math.min(MAX_ENERGY, 2.5 * launchEnergy(round.solution)), total, needed);
  const unit = COLUMN_MAX / full;
  const motion = Math.max(0, kinetic) * unit;
  const height = Math.max(0, potential) * unit;
  const lineY = GROUND_Y + needed * unit;
  const labelX = COLUMN_X - BAR_WIDTH / 2 - 0.2;
  // Keep a band label clear of the dashed line: if its natural place is on the line, step it to the nearer side.
  const clear = (y: number) => (Math.abs(y - lineY) < 0.32 ? lineY + (y >= lineY ? 0.36 : -0.36) : y);
  return (
    <group>
      <mesh position={[COLUMN_X, GROUND_Y - 0.05, 0]}>
        <boxGeometry args={[BAR_WIDTH + 0.5, 0.1, BAR_WIDTH + 0.5]} />
        <meshStandardMaterial color={PALETTE.slate} />
      </mesh>
      <Bar y={0} height={motion} color="orange" />
      <Bar y={motion} height={height} color="skyBlue" />
      {motion > 0.3 ? (
        <Label position={[labelX, clear(GROUND_Y + motion / 2), 0]} size={0.3} color="orange" anchorX="right">
          motion
        </Label>
      ) : null}
      {height > 0.3 ? (
        <Label position={[labelX, clear(GROUND_Y + motion + height / 2), 0]} size={0.3} color="skyBlue" anchorX="right">
          height
        </Label>
      ) : null}
      {total > 0 ? (
        <Label position={[COLUMN_X, GROUND_Y - 0.5, 0]} size={0.34}>
          {joules(total)}
        </Label>
      ) : null}
      <Line
        points={[
          [COLUMN_X - BAR_WIDTH / 2, lineY, BAR_WIDTH / 2 + 0.02],
          [COLUMN_X + BAR_WIDTH / 2 + 1.7, lineY, BAR_WIDTH / 2 + 0.02],
        ]}
        color={PALETTE.chalk}
        lineWidth={2.5}
        dashed
        dashSize={0.16}
        gapSize={0.1}
      />
      <Label position={[COLUMN_X + BAR_WIDTH / 2 + 0.2, lineY + 0.1, 0]} size={0.28} anchorX="left" anchorY="bottom">
        hoop height
      </Label>
    </group>
  );
}

/** The point where a pointer ray meets the flight plane z = 0. */
function onFlightPlane(event: ThreeEvent<PointerEvent>): { readonly x: number; readonly y: number } | undefined {
  const { origin, direction } = event.ray;
  if (Math.abs(direction.z) < 1e-9) return undefined;
  const t = -origin.z / direction.z;
  if (t <= 0) return undefined;
  return { x: origin.x + direction.x * t, y: origin.y + direction.y * t };
}

interface SceneProps {
  readonly round: SlingRound;
  readonly pull: Pull;
  readonly phase: Phase;
  readonly dragging: boolean;
  /** Seconds of flight shown so far. */
  readonly flightT: number;
  /** Pulls of the missed shots in this round. */
  readonly ghosts: readonly Pull[];
  readonly onGrab: () => void;
  readonly onPull: (dx: number, dy: number) => void;
  readonly onRelease: () => void;
}

function Scene({ round, pull, phase, dragging, flightT, ghosts, onGrab, onPull, onRelease }: SceneProps) {
  const launch = launchFor(round, pull);
  const aiming = phase === "aim";
  const armed = pull.strength >= MIN_STRENGTH;
  const offset = pullOffset(pull);
  const state = stateAt(launch, flightT);
  const ball: Point = aiming ? [LAUNCH_X + offset.x, offset.y, 0] : toWorld(round, state.x, state.y);
  const energy = aiming ? { kinetic: launchEnergy(pull), potential: 0 } : energyOf(launch, state);

  const crossing = hoopCrossing(round, launch);
  const sinceCrossing = !aiming && crossing.kind === "hit" && crossing.t !== undefined ? flightT - crossing.t : -1;
  const lit = sinceCrossing >= 0;
  const burstShare = sinceCrossing / playbackRate(round) / BURST_SECONDS;
  const burst = lit && burstShare < 1 ? burstShare : undefined;

  const release = (event: ThreeEvent<PointerEvent>) => {
    if (!dragging) return;
    event.stopPropagation();
    (event.target as Element).releasePointerCapture(event.pointerId);
    onRelease();
  };

  return (
    <>
      <Ground />
      <Slingshot ball={ball} stretched={aiming && pull.strength > 0} />
      <HoopRing centre={toWorld(round, round.hoop.x, round.hoop.y)} radius={round.hoop.radius * scaleOf(round)} lit={lit} burst={burst} />

      {ghosts.map((ghost, index) => {
        const missed = launchFor(round, ghost);
        return (
          <Line
            key={index}
            points={pathPoints(round, missed, 0, flightEnd(round, missed))}
            color={PALETTE.slate}
            lineWidth={1.5}
            dashed
            dashSize={0.22}
            gapSize={0.14}
          />
        );
      })}

      {aiming && armed ? (
        <>
          <AimArrow pull={pull} />
          <Line
            points={pathPoints(round, launch, 0, PREVIEW_SHARE * flightEnd(round, launch))}
            color={PALETTE.chalk}
            lineWidth={3}
            dashed
            dashSize={0.06}
            gapSize={0.12}
          />
        </>
      ) : null}
      {!aiming && flightT > 0 ? <Line points={pathPoints(round, launch, 0, flightT)} color={PALETTE.chalk} lineWidth={2.5} /> : null}

      <mesh position={ball}>
        <sphereGeometry args={[BALL_RADIUS, 24, 16]} />
        <meshStandardMaterial color={PALETTE.yellow} />
      </mesh>
      {aiming ? (
        <mesh
          position={ball}
          onPointerDown={(event) => {
            event.stopPropagation();
            (event.target as Element).setPointerCapture(event.pointerId);
            onGrab();
          }}
          onPointerMove={(event) => {
            if (!dragging) return;
            const point = onFlightPlane(event);
            if (point) onPull(point.x - LAUNCH_X, point.y);
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerOver={() => {
            document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
        >
          <sphereGeometry args={[GRAB_RADIUS, 16, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ) : null}
      {aiming && !dragging && !armed && ghosts.length === 0 ? (
        <Label position={[LAUNCH_X - 0.3, 1.1, 0]} size={0.34} anchorX="left">
          drag the ball back
        </Label>
      ) : null}

      <EnergyColumn round={round} kinetic={energy.kinetic} potential={energy.potential} />
    </>
  );
}

/** "Slingshot": pull the ball back, let go, and fly it through the hoop. */
export function ProjectileGame() {
  const rounds = useRounds("projectile-energy", SLING_ROUNDS.length);
  const reducedMotion = useReducedMotion();
  const [pull, setPull] = useState<Pull>(REST);
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<Phase>("aim");
  const [flightT, setFlightT] = useState(0);
  const [ghosts, setGhosts] = useState<readonly Pull[]>([]);

  const round = roundAt(rounds.round);
  const launch = launchFor(round, pull);
  const end = flightEnd(round, launch);
  const rate = playbackRate(round);
  const hit = hoopCrossing(round, launch).kind === "hit";
  const misses = ghosts.length;
  const { award } = rounds;

  useEffect(() => {
    if (phase !== "flying") return;
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const t = reducedMotion ? end : Math.min(end, ((now - start) / 1000) * rate);
      setFlightT(t);
      if (t < end) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (hit) {
        setPhase("done");
        award(scoreForShot(misses));
        return;
      }
      setGhosts((list) => [...list, pull]);
      if (misses + 1 >= MAX_SHOTS) {
        setPhase("done");
        award(0);
      } else {
        setPhase("aim");
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, reducedMotion, end, rate, hit, misses, pull, award]);

  const armed = pull.strength >= MIN_STRENGTH;
  const fire = () => {
    if (phase !== "aim" || !armed) return;
    setFlightT(0);
    setPhase("flying");
  };

  const reset = () => {
    setPull(REST);
    setDragging(false);
    setPhase("aim");
    setFlightT(0);
    setGhosts([]);
  };

  const aiming = phase === "aim";
  const done = phase === "done";
  const energy = launchEnergy(pull);
  const needed = hoopEnergy(round);
  const lastMiss = ghosts[ghosts.length - 1];
  const shotsLeft = MAX_SHOTS - misses - (phase === "flying" ? 1 : 0);
  const label = `Round ${rounds.round} of ${rounds.total} on ${round.place}: a slingshot on the left, a hoop ${round.hoop.x} metres away and ${
    round.hoop.y
  } metres up, and an energy column comparing the launch motion energy of ${joules(energy)} with the ${joules(needed)} the hoop's height costs.${
    done ? (hit ? " The ball flew through the hoop." : " The ball missed the hoop.") : ""
  }`;

  return (
    <Sandbox
      stage={
        <Stage label={label} camera={{ position: [-3, 3.4, 16] }}>
          <FreeCamera target={[1.4, 1.7, 0]} minDistance={8} maxDistance={45} enabled={!dragging} rotate={false} />
          <Redraw deps={[round, pull, phase, dragging, flightT, ghosts]} />
          <Scene
            round={round}
            pull={pull}
            phase={phase}
            dragging={dragging}
            flightT={flightT}
            ghosts={ghosts}
            onGrab={() => setDragging(true)}
            onPull={(dx, dy) => setPull(pullFromVector(dx, dy))}
            onRelease={() => {
              setDragging(false);
              fire();
            }}
          />
        </Stage>
      }
    >
      <GameHud rounds={rounds} />
      <p>Fly the ball through the hoop. Drag the ball back on the stage and let go, or use the sliders and Launch. You have {MAX_SHOTS} shots.</p>
      <p>
        {round.place}, gravity {round.gravity.toFixed(1)} m/s². {round.note}
      </p>
      {aiming ? (
        <>
          <Slider
            label="Pull strength"
            value={Math.round(pull.strength * 100)}
            min={0}
            max={100}
            format={(v) => `${v}%`}
            onChange={(v) => setPull((p) => ({ ...p, strength: v / 100 }))}
          />
          <Slider
            label="Aim angle"
            value={Math.round(pull.angleDeg)}
            {...ANGLE_RANGE}
            format={(v) => `${v}°`}
            onChange={(v) => setPull((p) => ({ ...p, angleDeg: v }))}
          />
        </>
      ) : null}
      <Readout label="Motion energy at launch" value={joules(energy)} />
      <Readout label="Energy the hoop's height costs" value={joules(needed)} />
      {done ? null : <Readout label="Shots left" value={String(shotsLeft)} />}
      {aiming && armed && !canReachHoopHeight(round, pull) ? <p aria-live="polite">Not enough energy to reach that height at any angle.</p> : null}
      {aiming && lastMiss ? <p aria-live="polite">{missLine(round, lastMiss)}</p> : null}
      {done ? <p aria-live="polite">{roundLine(round, pull, hit)}</p> : null}
      {rounds.finished ? (
        <>
          <p aria-live="polite">
            Final score: {rounds.score} of {rounds.total * 100}. {FINAL_LINE}
          </p>
          <ActionButton
            variant="primary"
            onClick={() => {
              rounds.restart();
              reset();
            }}
          >
            Play again
          </ActionButton>
        </>
      ) : done ? (
        <ActionButton
          variant="primary"
          onClick={() => {
            rounds.next();
            if (rounds.round < rounds.total) reset();
          }}
        >
          {rounds.round < rounds.total ? "Next round" : "See the final score"}
        </ActionButton>
      ) : (
        <ActionButton variant="primary" disabled={!aiming || !armed} onClick={fire}>
          Launch
        </ActionButton>
      )}
    </Sandbox>
  );
}
