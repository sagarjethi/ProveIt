import { useState } from "react";
import { ActionButton, BreakItHud, FreeCamera, Readout, Redraw, Sandbox, Slider, Stage, useCaseCounter, type BreakItProps } from "../kit";
import { GnomonSquare } from "./GnomonSquare";
import { odd, sumOfOdds } from "./model";

const SPAN = 7;
const DRAWABLE = 60;
const RANDOM_MAX = 10_000;

export function BreakIt({ challenge, honesty }: BreakItProps) {
  const counter = useCaseCounter();
  const [n, setN] = useState(7);

  const tryCase = (value: number) => {
    setN(value);
    // The left side is added up term by term; it is compared with n times n, not assumed equal.
    counter.record(sumOfOdds(value) !== value * value);
  };

  const sum = sumOfOdds(n);
  const drawn = Math.min(n, DRAWABLE);

  return (
    <Sandbox
        stage={
          <Stage label={`Square for n = ${n}`} camera={{ position: [0, 0, 14] }}>
            <FreeCamera wide={false} minDistance={6} maxDistance={30} maxPolarAngle={Math.PI} />
            <Redraw deps={[drawn]} />
            <GnomonSquare n={drawn} cell={SPAN / drawn} highlight={drawn} />
          </Stage>
        }
      >
        <p>{challenge.join(" ")}</p>
        <Slider label="Pick n" value={Math.min(n, DRAWABLE)} min={1} max={DRAWABLE} onChange={tryCase} />
        <ActionButton variant="primary" onClick={() => tryCase(1 + Math.floor(Math.random() * RANDOM_MAX))}>
          Try a random n up to {RANDOM_MAX.toLocaleString("en")}
        </ActionButton>
        <Readout label={`1 + 3 + ... + ${odd(n).toLocaleString("en")}, added one by one`} value={sum.toLocaleString("en")} />
        <Readout label={`${n.toLocaleString("en")} times ${n.toLocaleString("en")}`} value={(n * n).toLocaleString("en")} tone="invariant" />
        {n > DRAWABLE ? <p>Too many blocks to draw, so the picture shows {DRAWABLE}. The numbers are for n = {n.toLocaleString("en")}.</p> : null}
        <BreakItHud counter={counter} honesty={honesty} />
    </Sandbox>
  );
}
