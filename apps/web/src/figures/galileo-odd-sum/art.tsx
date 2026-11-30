import { Dots, Line, Solid } from "../iso/react/draw";
import {
  BALL_ART,
  BASE_ART,
  BELL_CLAPPER,
  CLOCK_ART,
  GANTRY_ART,
  RAMP_ART,
  STAND_ART,
} from "./geometry";
import { BellRampLive } from "./live";

/** The static parts as JSX, built once and handed to the live component in painter's order. */

const BASE = (
  <g key="base">
    <path className="iso-halo" d={BASE_ART.halo} />
    {BASE_ART.feet.map((parts, index) => (
      <g key={index}>
        {parts.map((paths, part) => (
          <Solid key={part} paths={paths} tone={part ? "mid" : "lo"} />
        ))}
      </g>
    ))}
    <Solid paths={BASE_ART.slab} tone="mid" />
    <Line d={BASE_ART.groove} tone="lo" />
    <Line d={BASE_ART.screwRings} tone="lo" />
    <Dots points={BASE_ART.screws} size={0.5} tone="mid" />
    <Solid paths={BASE_ART.label} tone="lo" crease="none" />
    <Line d={BASE_ART.labelLine} tone="faint" />
    <Line d={BASE_ART.labelRules} tone="lo" free />
    <Dots points={BASE_ART.labelScrews} size={0.45} tone="mid" />
    <Solid paths={BASE_ART.level} tone="mid" />
    <Line d={BASE_ART.vial} tone="lo" />
    <Line d={BASE_ART.vialMarks} tone="lo" />
    <Line d={BASE_ART.bubble} tone="mid" />
  </g>
);

const CLOCK = (
  <g key="clock">
    <Solid paths={CLOCK_ART.puck} tone="lo" />
    <Solid paths={CLOCK_ART.collar} tone="mid" />
    <Solid paths={CLOCK_ART.post} tone="mid" crease="none" />
    <Solid paths={CLOCK_ART.arm} tone="mid" />
    <Solid paths={CLOCK_ART.finial} tone="mid" />
  </g>
);

const BOB = <Solid key="bob" paths={CLOCK_ART.bob} tone="hi" />;

const CLOCK_PIN = <Dots key="pin" points={CLOCK_ART.pin} size={0.7} tone="hi" />;

const STAND = (
  <g key="stand">
    {STAND_ART.feet.map((paths, index) => (
      <Solid key={index} paths={paths} tone="lo" />
    ))}
    <Dots points={STAND_ART.footScrews} size={0.45} tone="mid" />
    <Solid
      paths={STAND_ART.outer}
      tone="mid"
      inner={<Line d={STAND_ART.outerSeam} tone="faint" />}
    />
    <Solid paths={STAND_ART.inner} tone="mid" />
    <Solid paths={STAND_ART.stem} tone="mid" crease="none" />
    <Solid paths={STAND_ART.knob} tone="mid" inner={<Line d={STAND_ART.knobRibs} tone="faint" />} />
    <Line d={STAND_ART.knobFace} tone="lo" />
    <Solid paths={STAND_ART.block} tone="mid" />
  </g>
);

const FAR_POSTS = (
  <g key="far-posts">
    {RAMP_ART.farPosts.map((paths, index) => (
      <Solid key={index} paths={paths} tone="mid" crease="none" />
    ))}
  </g>
);

const RAMP = (
  <g key="ramp">
    <Solid paths={RAMP_ART.beam} tone="mid" crease="lo" />
    <Line d={RAMP_ART.groove} tone="lo" />
    <Line d={RAMP_ART.notch} tone="lo" />
    <Solid paths={RAMP_ART.strip} tone="mid" crease="none" />
    <Line d={RAMP_ART.ticks} tone="lo" />
    <Line d={RAMP_ART.squares} tone="mid" />
    <Line d={RAMP_ART.zero} tone="hi" />
    <Dots points={RAMP_ART.stripScrews} size={0.45} tone="mid" />
    <Solid paths={RAMP_ART.backStop} tone="mid" />
    <Dots points={RAMP_ART.backStopScrews} size={0.45} tone="mid" />
    <Line d={RAMP_ART.slot} tone="lo" />
  </g>
);

const GATE = <Solid key="gate" paths={RAMP_ART.gate} tone="mid" />;

const BALL = (
  <g key="ball">
    <path className="iso-halo gb-shadow" d={BALL_ART.shadow} />
    <Solid paths={BALL_ART.ball} tone="hi" className="gb-ball" />
  </g>
);

const CLAPPER = <Solid key="clapper" paths={BELL_CLAPPER} tone="hi" />;

const GANTRY_FRONTS = GANTRY_ART.map((gantry, index) => (
  <g key={index}>
    <Solid paths={gantry.nearPost} tone="mid" crease="none" />
    <Dots points={gantry.screws} size={0.45} tone="mid" />
    <Solid paths={gantry.bar} tone="mid" />
    <Dots points={gantry.barPins} size={0.45} tone="mid" />
  </g>
));

const STOP = (
  <g key="stop">
    <Solid paths={RAMP_ART.felt} tone="lo" />
    <Solid paths={RAMP_ART.stop} tone="mid" />
    <Dots points={RAMP_ART.stopScrews} size={0.45} tone="mid" />
  </g>
);

const LABEL =
  "Galileo's bell ramp. A long grooved wooden ramp slopes down from left to right on two uprights over a base board. Five small bells hang from gantries over the groove at 1, 4, 9, 16 and 25 units from the top, and a strip along the side of the ramp carries one stud per unit, so the gaps between bells count 1, 3, 5, 7 and 9. A ball released from the top speeds up steadily and rings the bells one after another at equal intervals, in step with a pendulum that swings behind the ramp.";

export function BellRampArt() {
  return (
    <BellRampLive
      label={LABEL}
      base={BASE}
      clock={CLOCK}
      clockPin={CLOCK_PIN}
      bob={BOB}
      stand={STAND}
      farPosts={FAR_POSTS}
      ramp={RAMP}
      gate={GATE}
      ball={BALL}
      clapper={CLAPPER}
      gantryFronts={GANTRY_FRONTS}
      stop={STOP}
    />
  );
}
