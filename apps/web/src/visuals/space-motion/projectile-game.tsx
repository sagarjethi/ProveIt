import { Line } from "@react-three/drei";
import { useEffect, useState } from "react";
import {
  ActionButton,
  closenessScore,
  FreeCamera,
  GameHud,
  Label,
  PALETTE,
  Readout,
  Redraw,
  Sandbox,
  Slider,
  Stage,
  Toggle,
  useReducedMotion,
  useRounds,
  type PaletteName,
} from "../kit";
import {
  FEEDBACK,
  launchEnergy,
  launchFor,
  LEDGE_ROUNDS,
  ledgeEnergy,
  peakDistance,
  peakHeight,
  requiredSpeed,
  SCORE_TOLERANCE,
  sidewaysEnergy,
  SPEED_RANGE,
  targetEnergy,
  verdictFor,
  type LedgeRound,
} from "./projectile-game-model";
import { sampleAtFraction, type Launch } from "./projectile-model";

type Point = [number, number, number];
type Phase = "aim" | "flying" | "done";

/** World-unit box the ledge and the arc are scaled into. */
const FIT_WIDTH = 8.5;
const FIT_HEIGHT = 5;
/** Headroom kept above and beyond the ledge while aiming, as a factor of its height and distance. */
const HEADROOM = 1.2;
const PATH_X = -7;
const BALL_RADIUS = 0.18;
const COLUMN_X = 7;
/** Tallest the energy column may grow, in world units. */
const COLUMN_MAX = 6;
/** Share of the column a winning launch fills. */
const COLUMN_WIN_SHARE = 0.55;
const BAR_WIDTH = 0.7;
const PATH_SEGMENTS = 48;
const FLIGHT_MS = 1600;
const START_SPEED = 10;

const HINT =
  "At the top, the upward motion is all used up. Motion energy at launch = height energy at the ledge + the sideways motion energy that is left.";

function joules(value: number): string {
  return `${value.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} J`;
}

function metres(value: number): string {
  return `${value.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
}

/** Metres to world units: the ledge always fits, and after launch the whole arc does too. */
function worldScale(round: LedgeRound, speed: number, launched: boolean): number {
  const ledgeX = peakDistance(round, requiredSpeed(round));
  const high = Math.max(HEADROOM * round.ledgeHeight, launched ? peakHeight(round, speed) : 0);
  const far = Math.max(HEADROOM * ledgeX, launched ? peakDistance(round, speed) : 0, 1e-9);
  return Math.min(FIT_HEIGHT / high, FIT_WIDTH / far);
}

/** The path from launch up to `fraction` of the way to the top of the arc, in world units. */
function risePoints(launch: Launch, scale: number, fraction: number): Point[] {
  const count = Math.max(1, Math.ceil(PATH_SEGMENTS * fraction));
  const points: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const s = sampleAtFraction(launch, (fraction * i) / count / 2);
    points.push([PATH_X + s.x * scale, BALL_RADIUS + s.y * scale, 0]);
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

function Bar({ y, height, color }: { readonly y: number; readonly height: number; readonly color: PaletteName }) {
  if (height <= 1e-4) return null;
  return (
    <mesh position={[COLUMN_X, y + height / 2, 0]}>
      <boxGeometry args={[BAR_WIDTH, height, BAR_WIDTH]} />
      <meshStandardMaterial color={PALETTE[color]} />
    </mesh>
  );
}

const LEDGE_WIDTH = 1.3;
const LEDGE_GAP = BALL_RADIUS + 0.08;

/** A small platform on a post with a flag. Its top surface is where the ball's underside must arrive. */
function Ledge({ x, top, heightLabel }: { readonly x: number; readonly top: number; readonly heightLabel: string }) {
  const centre = x + LEDGE_GAP + LEDGE_WIDTH / 2;
  const flagX = centre + LEDGE_WIDTH / 2 - 0.15;
  return (
    <group>
      <mesh position={[centre, top / 2 - 0.06, 0]}>
        <boxGeometry args={[0.12, Math.max(0.01, top - 0.12), 0.12]} />
        <meshStandardMaterial color={PALETTE.slate} />
      </mesh>
      <mesh position={[centre, top - 0.06, 0]}>
        <boxGeometry args={[LEDGE_WIDTH, 0.12, 1.2]} />
        <meshStandardMaterial color={PALETTE.chalk} />
      </mesh>
      <mesh position={[flagX, top + 0.45, 0]}>
        <boxGeometry args={[0.05, 0.9, 0.05]} />
        <meshStandardMaterial color={PALETTE.chalk} />
      </mesh>
      <mesh position={[flagX - 0.24, top + 0.74, 0]}>
        <boxGeometry args={[0.44, 0.3, 0.03]} />
        <meshStandardMaterial color={PALETTE.bluishGreen} />
      </mesh>
      <Line
        points={[
          [PATH_X - 0.6, top + BALL_RADIUS, 0],
          [centre - LEDGE_WIDTH / 2, top + BALL_RADIUS, 0],
        ]}
        color={PALETTE.slate}
        lineWidth={1}
        dashed
        dashSize={0.16}
        gapSize={0.12}
      />
      <Label position={[centre, top + 1.25, 0]} size={0.36}>
        {heightLabel}
      </Label>
    </group>
  );
}

interface GameSceneProps {
  readonly round: LedgeRound;
  readonly speed: number;
  readonly phase: Phase;
  /** 0 at launch to 1 at the top of the arc. */
  readonly progress: number;
}

function GameScene({ round, speed, phase, progress }: GameSceneProps) {
  const launched = phase !== "aim";
  const launch = launchFor(round, speed);
  const scale = worldScale(round, speed, launched);
  const fraction = launched ? progress : 0;
  const sample = sampleAtFraction(launch, fraction / 2);

  const total = launchEnergy(speed);
  const target = targetEnergy(round, speed);
  const winning = launchEnergy(requiredSpeed(round));
  // One fixed scale per round, shrunk only when a bar would outgrow the column.
  const unit = Math.min((COLUMN_WIN_SHARE * COLUMN_MAX) / winning, COLUMN_MAX / Math.max(total, target));
  const motion = sample.kinetic * unit;
  const height = Math.max(0, sample.potential) * unit;
  const targetY = target * unit;
  const labelX = COLUMN_X - BAR_WIDTH / 2 - 0.25;

  return (
    <>
      <Ground />
      <Launcher angle={launch.angle} />
      <Ledge
        x={PATH_X + peakDistance(round, requiredSpeed(round)) * scale}
        top={round.ledgeHeight * scale}
        heightLabel={`${round.ledgeHeight} m`}
      />
      {fraction > 0 ? <Line points={risePoints(launch, scale, fraction)} color={PALETTE.chalk} lineWidth={2.5} /> : null}
      <mesh position={[PATH_X + sample.x * scale, BALL_RADIUS + sample.y * scale, 0]}>
        <sphereGeometry args={[BALL_RADIUS, 24, 16]} />
        <meshStandardMaterial color={PALETTE.yellow} />
      </mesh>

      <Bar y={0} height={motion} color="orange" />
      <Bar y={motion} height={height} color="skyBlue" />
      <Label position={[labelX, Math.max(0.25, motion / 2), 0]} size={0.34} color="orange" anchorX="right">
        motion
      </Label>
      {height > 0.3 ? (
        <Label position={[labelX, motion + height / 2, 0]} size={0.34} color="skyBlue" anchorX="right">
          height
        </Label>
      ) : null}
      <Line
        points={[
          [COLUMN_X - 1.3, targetY, 0],
          [COLUMN_X + 1.3, targetY, 0],
        ]}
        color={PALETTE.chalk}
        lineWidth={2}
        dashed
        dashSize={0.18}
        gapSize={0.12}
      />
      <Label position={[COLUMN_X + 1.45, targetY, 0]} size={0.34} anchorX="left">
        needed
      </Label>
    </>
  );
}

/** "Reach the ledge": choose the launch speed whose motion energy is exactly what the ledge costs. */
export function ProjectileGame() {
  const rounds = useRounds("projectile-energy", LEDGE_ROUNDS.length);
  const reducedMotion = useReducedMotion();
  const [speed, setSpeed] = useState(START_SPEED);
  const [phase, setPhase] = useState<Phase>("aim");
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(false);

  const round = LEDGE_ROUNDS[rounds.round - 1] ?? LEDGE_ROUNDS[0];
  const peak = peakHeight(round, speed);
  const points = closenessScore(peak, round.ledgeHeight, SCORE_TOLERANCE * round.ledgeHeight);
  const { award } = rounds;

  useEffect(() => {
    if (phase !== "flying") return;
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const next = Math.min(1, Math.max(0, (now - start) / FLIGHT_MS));
      setProgress(next);
      if (next < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setPhase("done");
        award(points);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, award, points]);

  const launchBall = () => {
    if (phase !== "aim") return;
    if (reducedMotion) {
      setProgress(1);
      setPhase("done");
      award(points);
    } else {
      setProgress(0);
      setPhase("flying");
    }
  };

  const reset = () => {
    setPhase("aim");
    setProgress(0);
    setSpeed(START_SPEED);
  };

  const done = phase === "done";
  const straightUp = round.angleDeg === 90;
  const label = `Round ${rounds.round} of ${rounds.total} on ${round.place}: a launcher tilted at ${round.angleDeg} degrees, a flagged ledge ${
    round.ledgeHeight
  } metres up, and an energy column comparing the launch motion energy with the energy the ledge needs.${
    done ? ` The ball peaked at ${metres(peak)}.` : ""
  }`;

  return (
    <Sandbox
      stage={
        <Stage label={label} camera={{ position: [0.75, 2.6, 22] }}>
          <FreeCamera target={[0.75, 2.2, 0]} minDistance={6} maxDistance={45} />
          <Redraw deps={[round, speed, phase, progress]} />
          <GameScene round={round} speed={speed} phase={phase} progress={progress} />
        </Stage>
      }
    >
      <GameHud rounds={rounds} />
      <p>
        Reach the ledge. {round.place}, gravity {round.gravity.toFixed(1)} m/s². The launcher is fixed at {round.angleDeg}°
        {straightUp ? " (straight up)" : ""} and the ledge is {round.ledgeHeight} m up. The ball has a mass of 1 kg. Pick the launch
        speed that tops out exactly at the ledge.
      </p>
      {phase === "aim" ? (
        <Slider label="Launch speed" value={speed} {...SPEED_RANGE} format={(v) => `${v.toFixed(1)} m/s`} onChange={setSpeed} />
      ) : (
        <Readout label="Launch speed" value={`${speed.toFixed(1)} m/s`} />
      )}
      <Readout label="Motion energy at launch" value={joules(launchEnergy(speed))} />
      <Readout label="Height energy at the ledge" value={joules(ledgeEnergy(round))} />
      {straightUp ? null : <Readout label="Sideways energy at the top" value={joules(sidewaysEnergy(round, speed))} />}
      {done ? (
        <>
          <Readout label="Peak height" value={metres(peak)} tone="invariant" />
          <Readout label="Ledge height" value={metres(round.ledgeHeight)} />
          <p aria-live="polite">{FEEDBACK[verdictFor(peak, round.ledgeHeight)]}</p>
        </>
      ) : null}
      {rounds.finished ? (
        <>
          <p aria-live="polite">
            Final score: {rounds.score} of {rounds.total * 100}.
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
        <ActionButton variant="primary" disabled={phase !== "aim"} onClick={launchBall}>
          Launch
        </ActionButton>
      )}
      <Toggle label="Show the hint" checked={hint} onChange={setHint} />
      {hint ? <p>{HINT}</p> : null}
    </Sandbox>
  );
}
