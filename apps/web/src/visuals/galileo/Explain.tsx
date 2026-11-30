import { Line, RoundedBox } from "@react-three/drei";
import {
  beatProgress,
  CameraRig,
  ease,
  findBeat,
  Label,
  lerp,
  PALETTE,
  ramp,
  stagger,
  usePlayerTime,
  type CameraShot,
  type ExplainProps,
  type Timeline,
} from "../kit";
import { distanceFallen, gnomonCell, odd } from "./model";

/** World size of one gap unit and of one block. */
const U = 0.5;
const TICKS = 4;
const N_MAX = 10;
const RULER_X = -5;
const TOP = 4;
const ROW_X = -3.4;
const SQUARE_X = -1.5;
const SQUARE_Y = -3;

const gnomonColor = (k: number) => (k % 2 === 1 ? PALETTE.orange : PALETTE.skyBlue);
const rulerY = (units: number) => TOP - units * U;

/** Side-on while the ball falls, swinging to face the blocks as they lift, then pulling back as the square grows. */
function shotsFor(timeline: Timeline): CameraShot[] {
  const liftBeat = findBeat(timeline, "lift");
  const claimBeat = findBeat(timeline, "claim");
  return [
    { at: 0, position: [-14, 1, 15], target: [RULER_X + 0.4, 0, 0], wide: 0 },
    { at: liftBeat.start, position: [-14, 1, 15], target: [RULER_X + 0.4, 0, 0], wide: 0 },
    { at: liftBeat.start + liftBeat.duration * 0.7, position: [-2.2, 0, 15], target: [-2.2, 0, 0], wide: 0 },
    { at: claimBeat.start, position: [-1.6, -0.6, 13], target: [-1.6, -0.6, 0], wide: 0 },
    { at: claimBeat.start + claimBeat.duration * 0.6, position: [1, -0.3, 13], target: [1, -0.3, 0], wide: 0 },
  ];
}

export function Explain({ player, reducedMotion }: ExplainProps) {
  const t = usePlayerTime(player);
  const timeline = player.getState().timeline;
  const drop = beatProgress(timeline, t, "drop");
  const gaps = beatProgress(timeline, t, "gaps");
  const lift = beatProgress(timeline, t, "lift");
  const bend = beatProgress(timeline, t, "bend");
  const claim = beatProgress(timeline, t, "claim");

  const shots = shotsFor(timeline);

  // The fall: 4 ticks spread over the first 85% of the drop beat, then the ball rests.
  const ticks = ramp(drop, 0.05, 0.85) * TICKS;
  const ballY = rulerY(distanceFallen(ticks));
  // Gnomon k > 4 drops in during its own slice of the claim beat.
  const lateAppear = (k: number) => {
    const slice = 0.75 / (N_MAX - TICKS);
    return ease.out(ramp(claim, 0.1 + (k - TICKS - 1) * slice, 0.1 + (k - TICKS) * slice));
  };
  let landed = TICKS;
  let arriving = TICKS;
  for (let k = TICKS + 1; k <= N_MAX; k++) {
    if (lateAppear(k) >= 1) landed = k;
    if (lateAppear(k) > 0) arriving = k;
  }
  const n = landed;

  const blocks = [];
  for (let k = 1; k <= N_MAX; k++) {
    const early = k <= TICKS;
    const appear = early ? ease.out(stagger(lift, k - 1, TICKS, 2.5)) : lateAppear(k);
    if (appear <= 0) continue;
    const toRow = early ? ease.inOut(ramp(stagger(lift, k - 1, TICKS, 2.5), 0.25, 1)) : 1;
    const toSquare = early ? ease.inOut(stagger(bend, k - 1, TICKS, 2)) : 1;
    for (let m = 0; m < odd(k); m++) {
      const onRuler = [RULER_X + 0.6, rulerY(distanceFallen(k - 1) + m + 0.5)] as const;
      const inRow = [ROW_X + m * U, 2.6 - (k - 1) * 1.1] as const;
      const cell = gnomonCell(k, m);
      const inSquare = [SQUARE_X + cell.i * U + U / 2, SQUARE_Y + cell.j * U + U / 2] as const;
      const x = lerp(lerp(onRuler[0], inRow[0], toRow), inSquare[0], toSquare);
      const y = lerp(lerp(onRuler[1], inRow[1], toRow), inSquare[1], toSquare);
      // Late gnomons drop in from just in front of the square.
      const z = early ? Math.sin(Math.PI * toSquare) * 0.6 : (1 - appear) * 2;
      blocks.push(
        <RoundedBox key={`${k}-${m}`} args={[1, 1, 1]} radius={0.12} smoothness={3} position={[x, y, z]} scale={appear * U * 0.92}>
          <meshStandardMaterial color={gnomonColor(k)} roughness={0.4} metalness={0.05} />
        </RoundedBox>,
      );
    }
  }

  const fadeRuler = 1 - ramp(bend, 0.5, 1) * 0.65;

  return (
    <>
      <CameraRig player={player} shots={shots} cut={reducedMotion} />

      {/* The ruler: a tall bar with a notch per gap unit. */}
      <mesh position={[RULER_X - 0.35, rulerY(8), -0.1]}>
        <boxGeometry args={[0.12, 16 * U + 0.4, 0.12]} />
        <meshStandardMaterial color={PALETTE.slate} transparent opacity={fadeRuler} />
      </mesh>
      {Array.from({ length: 17 }, (_, units) => (
        <mesh key={units} position={[RULER_X - 0.2, rulerY(units), -0.1]}>
          <boxGeometry args={[Math.sqrt(units) % 1 === 0 ? 0.5 : 0.22, 0.03, 0.05]} />
          <meshStandardMaterial color={PALETTE.chalk} transparent opacity={fadeRuler} />
        </mesh>
      ))}

      {/* Ghosts: where the ball was at each tick. */}
      {Array.from({ length: TICKS + 1 }, (_, tick) =>
        ticks >= tick ? (
          <group key={tick}>
            <mesh position={[RULER_X + 0.15, rulerY(distanceFallen(tick)), 0]}>
              <sphereGeometry args={[0.2, 24, 16]} />
              <meshStandardMaterial color={PALETTE.chalk} transparent opacity={0.3 * fadeRuler} />
            </mesh>
            <Label position={[RULER_X - 0.9, rulerY(distanceFallen(tick)), 0]} size={0.34} color="chalk" opacity={fadeRuler * 0.65} anchorX="right">
              {`tick ${tick}`}
            </Label>
          </group>
        ) : null,
      )}

      {/* The ball. */}
      <mesh position={[RULER_X + 0.15, ballY, 0]}>
        <sphereGeometry args={[0.22, 32, 24]} />
        <meshStandardMaterial color={PALETTE.chalk} emissive={PALETTE.chalk} emissiveIntensity={0.25} transparent opacity={fadeRuler} />
      </mesh>

      {/* The gaps light up one after another and count themselves. */}
      {Array.from({ length: TICKS }, (_, index) => {
        const k = index + 1;
        const shown = ease.out(stagger(gaps, index, TICKS, 1.5)) * (1 - ramp(lift, 0.1, 0.5));
        if (shown <= 0) return null;
        const from = rulerY(distanceFallen(k - 1));
        const to = rulerY(distanceFallen(k));
        return (
          <group key={k}>
            <Line points={[[RULER_X + 0.6, from, 0], [RULER_X + 0.6, lerp(from, to, shown), 0]]} color={gnomonColor(k)} lineWidth={5} />
            <Label position={[RULER_X + 1.2, (from + to) / 2, 0]} size={0.52} color={k % 2 === 1 ? "orange" : "skyBlue"} opacity={shown}>
              {odd(k)}
            </Label>
          </group>
        );
      })}

      {blocks}

      {/* Row counts while the blocks sit in rows. */}
      {Array.from({ length: TICKS }, (_, index) => {
        const k = index + 1;
        const shown = ramp(stagger(lift, index, TICKS, 2.5), 0.8, 1) * (1 - ramp(stagger(bend, index, TICKS, 2), 0, 0.3));
        return (
          <Label key={k} position={[ROW_X + odd(k) * U + 0.3, 2.6 - index * 1.1, 0]} size={0.34} color={k % 2 === 1 ? "orange" : "skyBlue"} opacity={shown} anchorX="left">
            {odd(k)}
          </Label>
        );
      })}

      {/* The square measures itself. */}
      <Label position={[SQUARE_X + (n * U) / 2, SQUARE_Y - 0.5, 0]} size={0.36} opacity={ramp(bend, 0.9, 1)}>
        {`${n} wide`}
      </Label>
      <Label position={[SQUARE_X + (arriving * U) / 2, SQUARE_Y + arriving * U + 0.6, 0]} size={0.44} color="yellow" opacity={ramp(bend, 0.92, 1)}>
        {`${n} × ${n} = ${n * n} blocks`}
      </Label>
    </>
  );
}
