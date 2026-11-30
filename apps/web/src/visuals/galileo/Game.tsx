import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { Plane, Vector3, type Group } from "three";
import {
  ActionButton,
  FreeCamera,
  GameHud,
  Label,
  PALETTE,
  Redraw,
  Sandbox,
  Slider,
  Stage,
  Toggle,
  useReducedMotion,
  useRounds,
} from "../kit";
import { rhythmScore, ringGaps, ringTimes } from "./model";
import styles from "./Game.module.css";

/** Length of the ramp in the scene. Each level divides it into its own number of units. */
const RAMP_LENGTH = 13;
const TILT = 0.16;
const SNAP = 0.5;
/** Seconds of real time per tick of the model. */
const TICK_SECONDS = 0.62;
const ROLLS_PER_ROUND = 4;
const GOOD_ENOUGH = 95;

interface Level {
  readonly bells: number;
  /** How many units long the ramp is. */
  readonly units: number;
  /** Units between the numbers printed on the ramp, or 0 for an unnumbered ramp. */
  readonly numberEvery: number;
}

const LEVELS: readonly Level[] = [
  { bells: 3, units: 10, numberEvery: 1 },
  { bells: 4, units: 17, numberEvery: 2 },
  { bells: 5, units: 26, numberEvery: 0 },
];

/** Bells start evenly spaced: the natural first guess, and the wrong one. */
function startPositions(level: Level): number[] {
  const step = Math.floor((level.units - 1) / level.bells);
  return Array.from({ length: level.bells }, (_, index) => (index + 1) * step);
}

const FLOOR = new Plane(new Vector3(0, 0, 1), 0);
const hit = new Vector3();

/** One short bell note, synthesised on the spot. */
function ping(audio: AudioContext): void {
  const now = audio.currentTime;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.28, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
  gain.connect(audio.destination);
  for (const [frequency, level] of [
    [1320, 1],
    [2640, 0.35],
    [3960, 0.12],
  ] as const) {
    const partial = audio.createGain();
    partial.gain.value = level;
    partial.connect(gain);
    const tone = audio.createOscillator();
    tone.type = "sine";
    tone.frequency.value = frequency;
    tone.connect(partial);
    tone.start(now);
    tone.stop(now + 0.75);
  }
}

type Phase = "place" | "roll" | "heard";

/**
 * Ring the bells: Galileo's own experiment as a game. The viewer drags bells along a
 * ramp, lets the ball roll, and listens. The beat is even only when the bells sit at
 * 1, 4, 9, 16, 25 (times any unit), so the ear finds the odd-number law.
 */
export function Game() {
  const rounds = useRounds("galileo-odd-sum", LEVELS.length);
  const reducedMotion = useReducedMotion();
  const level = LEVELS[rounds.round - 1] ?? (LEVELS[0] as Level);

  const [positions, setPositions] = useState(() => startPositions(level));
  const [phase, setPhase] = useState<Phase>("place");
  const [ticks, setTicks] = useState(0);
  const [rollsLeft, setRollsLeft] = useState(ROLLS_PER_ROUND);
  const [bestRoll, setBestRoll] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);
  const [sound, setSound] = useState(true);

  const ramp = useRef<Group>(null);
  const audio = useRef<AudioContext | null>(null);

  const RAMP_UNITS = level.units;
  const UNIT = RAMP_LENGTH / RAMP_UNITS;
  const times = ringTimes(positions);
  const endTicks = Math.sqrt(RAMP_UNITS);
  const closed = rounds.lastAward !== undefined;

  const moveBell = (index: number, units: number) => {
    if (phase === "roll" || closed) return;
    setPositions((current) => {
      const low = (current[index - 1] ?? 0) + SNAP;
      const high = (current[index + 1] ?? RAMP_UNITS + SNAP) - SNAP;
      const snapped = Math.round(Math.min(high, Math.max(low, units)) / SNAP) * SNAP;
      if (snapped === current[index]) return current;
      const next = [...current];
      next[index] = snapped;
      return next;
    });
    if (phase === "heard") {
      setPhase("place");
      setTicks(0);
    }
  };

  const finishRoll = () => {
    const score = rhythmScore(positions);
    const best = Math.max(bestRoll, score);
    const left = rollsLeft - 1;
    setTicks(endTicks);
    setPhase("heard");
    setBestRoll(best);
    setRollsLeft(left);
    if (score >= GOOD_ENOUGH || left === 0) rounds.award(best);
  };

  useEffect(() => {
    if (phase !== "roll") return;
    let frame = 0;
    let start: number | undefined;
    let rung = 0;
    const loop = (now: number) => {
      start ??= now;
      const t = (now - start) / 1000 / TICK_SECONDS;
      while (rung < times.length && t >= (times[rung] as number)) {
        if (sound && audio.current) ping(audio.current);
        rung++;
      }
      if (t < endTicks) {
        setTicks(t);
        frame = requestAnimationFrame(loop);
      } else {
        finishRoll();
      }
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one roll per "roll" phase; bells cannot move while it runs
  }, [phase]);

  const roll = () => {
    if (sound) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
    if (reducedMotion) finishRoll();
    else {
      setTicks(0);
      setPhase("roll");
    }
  };

  const startRound = (target: Level) => {
    setPositions(startPositions(target));
    setPhase("place");
    setTicks(0);
    setRollsLeft(ROLLS_PER_ROUND);
    setBestRoll(0);
  };

  const nextRound = () => {
    const upcoming = LEVELS[rounds.round];
    rounds.next();
    if (upcoming) startRound(upcoming);
  };

  const restart = () => {
    rounds.restart();
    startRound(LEVELS[0] as Level);
  };

  /** Where along the ramp the pointer is, in units. */
  const unitsUnder = (event: ThreeEvent<PointerEvent>): number | undefined => {
    if (!ramp.current || !event.ray.intersectPlane(FLOOR, hit)) return undefined;
    return ramp.current.worldToLocal(hit).x / UNIT;
  };

  const grab = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    if (phase === "roll" || closed) return;
    event.stopPropagation();
    (event.target as Element).setPointerCapture(event.pointerId);
    setDragging(index);
  };
  const drag = (index: number) => (event: ThreeEvent<PointerEvent>) => {
    if (dragging !== index) return;
    event.stopPropagation();
    const units = unitsUnder(event);
    if (units !== undefined) moveBell(index, units);
  };
  const release = (event: ThreeEvent<PointerEvent>) => {
    (event.target as Element).releasePointerCapture?.(event.pointerId);
    setDragging(null);
  };

  const ballUnits = Math.min(RAMP_UNITS, ticks * ticks);
  const gaps = ringGaps(positions);
  const lastScore = rhythmScore(positions);
  const heard = phase === "heard";
  const speedingUp = gaps.every((gap, index) => index === 0 || gap <= (gaps[index - 1] as number) + 1e-9) && lastScore < GOOD_ENOUGH;

  return (
    <Sandbox
      stage={
        <Stage
          label={`A ramp with ${level.bells} bells at ${positions.join(", ")} units from the top. Drag a bell to move it.`}
          camera={{ position: [3.5, 4.5, 13.5] }}
        >
          <FreeCamera target={[0, 0.9, 0]} enabled={dragging === null} rotate={false} minDistance={8} maxDistance={40} />
          <Redraw deps={[positions, ticks, phase, dragging, rounds.round]} />

          <group ref={ramp} position={[-RAMP_LENGTH / 2, 1.6, 0]} rotation={[0, 0, -TILT]}>
            {/* The ramp, its groove and a notch per unit. */}
            <mesh position={[RAMP_LENGTH / 2, -0.14, 0]}>
              <boxGeometry args={[RAMP_LENGTH + 1, 0.2, 1.1]} />
              <meshStandardMaterial color={PALETTE.slate} roughness={0.7} />
            </mesh>
            {Array.from({ length: RAMP_UNITS + 1 }, (_, units) => (
              <mesh key={units} position={[units * UNIT, -0.03, 0.42]}>
                <boxGeometry args={[0.03, 0.02, units % 5 === 0 ? 0.3 : 0.16]} />
                <meshStandardMaterial color={PALETTE.chalk} />
              </mesh>
            ))}
            {level.numberEvery > 0
              ? Array.from({ length: Math.floor(RAMP_UNITS / level.numberEvery) + 1 }, (_, i) => i * level.numberEvery).map((units) => (
                  <Label key={units} position={[units * UNIT, -0.55, 0.6]} size={0.28} color="chalk" opacity={0.7}>
                    {units}
                  </Label>
                ))
              : null}

            {/* Release catch at the top and a stop at the bottom. */}
            <mesh position={[-0.35, 0.2, 0]}>
              <boxGeometry args={[0.12, 0.5, 0.9]} />
              <meshStandardMaterial color={PALETTE.chalk} />
            </mesh>
            <mesh position={[RAMP_LENGTH + 0.35, 0.15, 0]}>
              <boxGeometry args={[0.2, 0.5, 1.1]} />
              <meshStandardMaterial color={PALETTE.slate} />
            </mesh>

            {/* The bells: each hangs from a gantry over the groove and can be dragged along the ramp. */}
            {positions.map((units, index) => {
              const since = ticks - (times[index] as number);
              const swing = since >= 0 && phase !== "place" ? Math.sin(since * 14) * Math.exp(-since * 2.2) * 0.55 : 0;
              const lit = since >= 0 && since < 0.35 && phase !== "place";
              const active = dragging === index;
              return (
                <group key={index} position={[units * UNIT, 0, 0]}>
                  {[-0.5, 0.5].map((side) => (
                    <mesh key={side} position={[0, 0.7, side]}>
                      <boxGeometry args={[0.07, 1.4, 0.07]} />
                      <meshStandardMaterial color={active ? PALETTE.yellow : PALETTE.chalk} />
                    </mesh>
                  ))}
                  <mesh position={[0, 1.4, 0]}>
                    <boxGeometry args={[0.07, 0.07, 1.07]} />
                    <meshStandardMaterial color={active ? PALETTE.yellow : PALETTE.chalk} />
                  </mesh>
                  <group position={[0, 1.36, 0]} rotation={[0, 0, swing]}>
                    <mesh position={[0, -0.45, 0]}>
                      <coneGeometry args={[0.26, 0.42, 24, 1, true]} />
                      <meshStandardMaterial
                        color={PALETTE.orange}
                        emissive={PALETTE.orange}
                        emissiveIntensity={lit ? 1.4 : 0.05}
                        metalness={0.5}
                        roughness={0.35}
                        side={2}
                      />
                    </mesh>
                    <mesh position={[0, -0.7, 0]}>
                      <sphereGeometry args={[0.06, 12, 8]} />
                      <meshStandardMaterial color={PALETTE.chalk} />
                    </mesh>
                  </group>
                  <Label position={[0, 1.85, 0]} size={0.3} color={active ? "yellow" : "chalk"}>
                    {level.numberEvery > 0 || heard ? units : `bell ${index + 1}`}
                  </Label>
                  {/* A generous invisible handle, so the bell is easy to grab on a phone. */}
                  <mesh
                    position={[0, 0.8, 0]}
                    onPointerDown={grab(index)}
                    onPointerMove={drag(index)}
                    onPointerUp={release}
                    onPointerCancel={release}
                  >
                    <boxGeometry args={[0.9, 2.2, 1.4]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                </group>
              );
            })}

            {/* The ball. */}
            <mesh position={[ballUnits * UNIT, 0.19, 0]}>
              <sphereGeometry args={[0.2, 32, 24]} />
              <meshStandardMaterial color={PALETTE.chalk} emissive={PALETTE.chalk} emissiveIntensity={0.3} />
            </mesh>
          </group>
        </Stage>
      }
    >
      <p>
        Galileo hung bells over a ramp and moved them until a rolling ball rang them on an even beat. Do the same: drag
        the bells along the ramp, let the ball go, and listen.
      </p>

      <div className={styles.rhythm} role="img" aria-label={`Waits between rings: ${gaps.map((gap) => gap.toFixed(2)).join(", ")} ticks`}>
        <span className={styles.rhythmLabel}>{heard || phase === "roll" ? "What you heard" : "The beat will show here"}</span>
        <div className={styles.strip}>
          {times.map((time, index) => (
            <span
              key={index}
              className={styles.ring}
              data-rung={phase !== "place" && ticks >= time}
              style={{ left: `${(time / endTicks) * 100}%` }}
            />
          ))}
          <span className={styles.playhead} style={{ left: `${(Math.min(ticks, endTicks) / endTicks) * 100}%` }} />
        </div>
      </div>

      {heard ? (
        <p>
          {lastScore >= GOOD_ENOUGH
            ? `An even beat. The gaps between your bells grow like the odd numbers: ${positions
                .map((units, index) => units - (positions[index - 1] ?? 0))
                .join(", ")}.`
            : speedingUp
              ? "The rings came faster and faster. The ball is speeding up, so each bell has to sit further from the last one than the one before."
              : "Not quite even. Listen for the wait that is too long or too short, and move that bell."}{" "}
          Evenness: {lastScore} of 100.
        </p>
      ) : null}

      {closed ? (
        rounds.finished ? (
          <ActionButton variant="primary" onClick={restart}>
            Play again
          </ActionButton>
        ) : (
          <ActionButton variant="primary" onClick={nextRound}>
            {rounds.round === LEVELS.length ? "See the final score" : `Next: ${(LEVELS[rounds.round] as Level).bells} bells`}
          </ActionButton>
        )
      ) : (
        <ActionButton variant="primary" onClick={roll} disabled={phase === "roll"}>
          {phase === "roll" ? "Rolling" : `Let the ball go (${rollsLeft} ${rollsLeft === 1 ? "try" : "tries"} left)`}
        </ActionButton>
      )}

      {rounds.finished ? (
        <p>
          You scored {rounds.score} of {LEVELS.length * 100}. Your ear found it for five bells. That the odd numbers add
          up to a square for every count of bells is what the Lean proof settles.
        </p>
      ) : null}

      <details className={styles.fine}>
        <summary>Move the bells without dragging</summary>
        {positions.map((units, index) => (
          <Slider
            key={index}
            label={`Bell ${index + 1}, units from the top`}
            value={units}
            min={SNAP}
            max={RAMP_UNITS}
            step={SNAP}
            onChange={(value) => moveBell(index, value)}
          />
        ))}
      </details>
      <Toggle label="Sound" checked={sound} onChange={setSound} />
      <GameHud rounds={rounds} />
    </Sandbox>
  );
}
