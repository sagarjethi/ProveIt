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
} from "../kit";
import { distanceFallen, gap } from "./model";

/** Ticks already seen at the start of each round; the player predicts the next one. */
const ROUNDS = [1, 2, 3, 4, 5] as const;
const RULER_UNITS = 40;
const U = 0.2;
const TOP = (RULER_UNITS * U) / 2;
const DROP_MS = 900;

const y = (units: number) => TOP - units * U;

type Phase = "aim" | "drop" | "done";

/**
 * Catch the ball: the viewer has seen where the ball was at each tick so far and must
 * place the catcher where it will be at the next tick. Winning needs the pattern
 * (the next gap is the next odd number), which is the claim itself.
 */
export function Game() {
  const rounds = useRounds("galileo-odd-sum", ROUNDS.length);
  const reducedMotion = useReducedMotion();
  const seen = ROUNDS[rounds.round - 1] ?? 1;
  const target = distanceFallen(seen + 1);
  const nextGap = gap(seen + 1);

  const [guess, setGuess] = useState(distanceFallen(seen) + 1);
  const [phase, setPhase] = useState<Phase>("aim");
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(false);

  const finish = () => {
    setProgress(1);
    setPhase("done");
    rounds.award(closenessScore(guess, target, nextGap));
  };

  useEffect(() => {
    if (phase !== "drop") return;
    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const p = Math.min(1, (now - start) / DROP_MS);
      if (p < 1) {
        setProgress(p);
        frame = requestAnimationFrame(loop);
      } else {
        finish();
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one drop per "drop" phase; guess and target are fixed while it runs
  }, [phase]);

  const drop = () => (reducedMotion ? finish() : setPhase("drop"));

  const nextRound = () => {
    const upcoming = ROUNDS[rounds.round] ?? 1;
    rounds.next();
    setGuess(distanceFallen(upcoming) + 1);
    setProgress(0);
    setPhase("aim");
  };

  const restart = () => {
    rounds.restart();
    setGuess(distanceFallen(ROUNDS[0]) + 1);
    setProgress(0);
    setPhase("aim");
  };

  const ballUnits = distanceFallen(seen + progress);
  const miss = guess - target;
  const lastRound = rounds.round === ROUNDS.length;

  return (
    <Sandbox
      stage={
        <Stage
          label={`A ball falling along a ruler. It has been at ${Array.from({ length: seen + 1 }, (_, t) => distanceFallen(t)).join(", ")} units at each tick so far. The catcher is at ${guess} units.`}
          camera={{ position: [3, 0, 10] }}
        >
          <FreeCamera minDistance={8} maxDistance={30} maxPolarAngle={Math.PI} />
          <Redraw deps={[guess, progress, phase, hint, rounds.round]} />

          {/* Ruler with a notch every unit and a longer one every five. */}
          <mesh position={[-0.5, 0, -0.1]}>
            <boxGeometry args={[0.1, RULER_UNITS * U + 0.3, 0.1]} />
            <meshStandardMaterial color={PALETTE.slate} />
          </mesh>
          {Array.from({ length: RULER_UNITS + 1 }, (_, units) => (
            <mesh key={units} position={[-0.36, y(units), -0.1]}>
              <boxGeometry args={[units % 5 === 0 ? 0.36 : 0.18, 0.02, 0.04]} />
              <meshStandardMaterial color={PALETTE.chalk} />
            </mesh>
          ))}
          {[0, 10, 20, 30, 40].map((units) => (
            <Label key={units} position={[-1.1, y(units), 0]} size={0.22} color="slate" anchorX="right">
              {units}
            </Label>
          ))}

          {/* Where the ball was at each tick so far. */}
          {Array.from({ length: seen + 1 }, (_, tick) => (
            <mesh key={tick} position={[0, y(distanceFallen(tick)), 0]}>
              <sphereGeometry args={[0.13, 20, 14]} />
              <meshStandardMaterial color={PALETTE.chalk} transparent opacity={0.35} />
            </mesh>
          ))}

          {/* With the hint on, the gaps so far count themselves. */}
          {hint
            ? Array.from({ length: seen }, (_, index) => {
                const k = index + 1;
                const from = y(distanceFallen(k - 1));
                const to = y(distanceFallen(k));
                const tone = k % 2 === 1 ? "orange" : "skyBlue";
                return (
                  <group key={k}>
                    <Line points={[[0.35, from, 0], [0.35, to, 0]]} color={PALETTE[tone]} lineWidth={4} />
                    <Label position={[0.75, (from + to) / 2, 0]} size={0.26} color={tone}>
                      {gap(k)}
                    </Label>
                  </group>
                );
              })
            : null}

          {/* The catcher: an open cup the viewer slides along the ruler. */}
          <group position={[0, y(guess), 0]}>
            <mesh position={[0, -0.16, 0]}>
              <boxGeometry args={[0.7, 0.06, 0.5]} />
              <meshStandardMaterial color={PALETTE.yellow} />
            </mesh>
            <mesh position={[-0.35, -0.04, 0]}>
              <boxGeometry args={[0.06, 0.3, 0.5]} />
              <meshStandardMaterial color={PALETTE.yellow} />
            </mesh>
            <mesh position={[0.35, -0.04, 0]}>
              <boxGeometry args={[0.06, 0.3, 0.5]} />
              <meshStandardMaterial color={PALETTE.yellow} />
            </mesh>
            <Label position={[1.5, -0.05, 0]} size={0.26} color="yellow" anchorX="left">
              {`catcher at ${guess}`}
            </Label>
          </group>

          {/* The ball. */}
          <mesh position={[0, y(ballUnits), 0]}>
            <sphereGeometry args={[0.15, 28, 20]} />
            <meshStandardMaterial color={PALETTE.chalk} emissive={PALETTE.chalk} emissiveIntensity={0.3} />
          </mesh>
          {phase === "done" ? (
            <Label position={[-1.1, y(target) - 0.02, 0.2]} size={0.26} anchorX="right">
              {`tick ${seen + 1}: ${target}`}
            </Label>
          ) : null}
        </Stage>
      }
    >
      <p>
        The ball has been dropped and a flash showed where it was at each tick. Slide the catcher to where the ball
        will be at tick {seen + 1}, then let it fall.
      </p>
      <Slider
        label="Catcher position (units from the top)"
        value={guess}
        min={distanceFallen(seen)}
        max={RULER_UNITS}
        onChange={(value) => phase === "aim" && setGuess(value)}
      />
      <Toggle label="Show the hint: count the gaps so far" checked={hint} onChange={setHint} />
      {phase === "aim" ? (
        <ActionButton variant="primary" onClick={drop}>
          Let it fall
        </ActionButton>
      ) : phase === "done" && !rounds.finished ? (
        <ActionButton variant="primary" onClick={nextRound}>
          {lastRound ? "See the final score" : "Next round"}
        </ActionButton>
      ) : rounds.finished ? (
        <ActionButton variant="primary" onClick={restart}>
          Play again
        </ActionButton>
      ) : (
        <ActionButton onClick={() => undefined} disabled>
          Falling
        </ActionButton>
      )}
      {phase === "done" ? (
        <>
          <Readout label={`Where it was at tick ${seen + 1}`} value={`${target} units`} tone="invariant" />
          <p>
            {miss === 0
              ? "Caught it exactly. "
              : `The catcher was ${Math.abs(miss)} ${Math.abs(miss) === 1 ? "unit" : "units"} too ${miss > 0 ? "low" : "high"}. `}
            In that tick the ball fell {nextGap} units, the next odd number: {distanceFallen(seen)} + {nextGap} = {target},
            which is {seen + 1} times {seen + 1}.
          </p>
        </>
      ) : null}
      {rounds.finished ? (
        <p>
          You scored {rounds.score} of {ROUNDS.length * 100}. Five catches are five examples. That the pattern holds for
          every tick is what the Lean proof settles.
        </p>
      ) : null}
      <GameHud rounds={rounds} />
    </Sandbox>
  );
}
