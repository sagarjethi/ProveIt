import { FigureCard } from "../shared/card";
import { BellRampArt } from "./art";
import { BELL_DISTANCES, BELLS, GAPS, TRACK, readoutOf } from "./model";
import "./galileo.css";

const list = (numbers: readonly number[]) =>
  `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1] ?? ""}`;

/** Fig 1: Galileo's bell ramp, for the claim that the first n odd numbers add up to n times n. */
export default function GalileoOddSumFigure() {
  return (
    <FigureCard
      fig="Fig 1"
      title="Galileo's bell ramp"
      hint="Drag the ball"
      readout={readoutOf(0)}
      keys={[
        { mark: "lit", label: "The ball, rolling from rest" },
        { mark: "raised", label: `A bell at ${list(BELL_DISTANCES)}` },
        { mark: "red", label: `Studs, one per unit: ${list(GAPS)} between bells` },
      ]}
      caption={`The ball speeds up steadily, so on each swing of the pendulum it covers ${list(GAPS)} units of ramp. The bells hang at the running totals, ${list(BELL_DISTANCES)}, and that is why they ring on an even beat: ${GAPS.join(" + ")} = ${TRACK}, which is ${BELLS} times ${BELLS}.`}
    >
      <BellRampArt />
    </FigureCard>
  );
}
