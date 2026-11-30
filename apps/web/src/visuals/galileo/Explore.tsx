import { useState } from "react";
import { FreeCamera, Readout, Redraw, Sandbox, Slider, Stage, Toggle } from "../kit";
import { GnomonSquare } from "./GnomonSquare";
import { odd, sumOfOdds } from "./model";

const SPAN = 7;

export function Explore() {
  const [n, setN] = useState(4);
  const [why, setWhy] = useState(true);
  const sum = sumOfOdds(n);
  const terms = n <= 5 ? Array.from({ length: n }, (_, i) => odd(i + 1)).join(" + ") : `1 + 3 + 5 + ... + ${odd(n)}`;

  return (
    <Sandbox
      stage={
        <Stage label={`A square of ${n} by ${n} blocks built from ${n} L-shaped layers`} camera={{ position: [0, 0, 14] }}>
          <FreeCamera wide={false} minDistance={6} maxDistance={30} maxPolarAngle={Math.PI} />
          <Redraw deps={[n, why]} />
          <GnomonSquare n={n} cell={SPAN / n} highlight={why ? n : 0} />
        </Stage>
      }
    >
      <Slider label="How many odd numbers to add (n)" value={n} min={1} max={50} onChange={setN} />
      <Toggle label="Show why: single out the newest L" checked={why} onChange={setWhy} />
      <Readout label={terms} value={String(sum)} />
      <Readout label={`${n} times ${n}`} value={String(n * n)} tone="invariant" />
      {why ? (
        <p>
          The newest L has {odd(n)} blocks: {n - 1} along the top, {n - 1} down the side and 1 in the corner. It wraps
          the {n - 1} by {n - 1} square exactly, because its arms are as long as that square is wide.
        </p>
      ) : null}
    </Sandbox>
  );
}
