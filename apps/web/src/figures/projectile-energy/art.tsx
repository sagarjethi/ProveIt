import { Dots, Line, Solid } from "../iso/react/draw";
import { BALL_ART, BASE_ART, BOARD_ART, GAUGE_ART, LAUNCHER_ART, TRAY_ART } from "./geometry";
import { LauncherBenchLive } from "./live";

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
    <Solid paths={BASE_ART.rule} tone="lo" crease="none" />
    <Line d={BASE_ART.ruleMinor} tone="lo" />
    <Line d={BASE_ART.ruleMajor} tone="mid" />
    <Dots points={BASE_ART.ruleScrews} size={0.45} tone="mid" />
    <Solid paths={BASE_ART.label} tone="lo" crease="none" />
    <Line d={BASE_ART.labelLine} tone="faint" />
    <Line d={BASE_ART.labelRules} tone="lo" free />
    <Dots points={BASE_ART.labelScrews} size={0.45} tone="mid" />
  </g>
);

const BOARD = (
  <g key="board">
    <Solid paths={BOARD_ART.slab} tone="mid" crease="lo" />
    <Line d={BOARD_ART.rows} tone="faint" />
    <Line d={BOARD_ART.columns} tone="faint" />
    <Line d={BOARD_ART.frame} tone="lo" />
    <Line d={BOARD_ART.zero} tone="lo" />
    <Line d={BOARD_ART.level} tone="mid" />
    <Dots points={BOARD_ART.screws} size={0.45} tone="mid" />
  </g>
);

const CLAMPS = (
  <g key="clamps">
    {BOARD_ART.clamps.map((paths, index) => (
      <Solid key={index} paths={paths} tone="mid" />
    ))}
    <Dots points={BOARD_ART.clampScrews} size={0.5} tone="mid" />
  </g>
);

const SHADOW = <path key="shadow" className="iso-halo pe-shadow" d={BALL_ART.shadow} />;

const SCALE = (
  <g key="scale">
    <Solid paths={GAUGE_ART.foot} tone="lo" />
    <Solid paths={GAUGE_ART.scale} tone="mid" crease="lo" />
    <Line d={GAUGE_ART.scaleEdge} tone="lo" />
    <Line d={GAUGE_ART.halves} tone="lo" />
    <Line d={GAUGE_ART.tenths} tone="lo" />
    <Line d={GAUGE_ART.ends} tone="mid" />
    <Dots points={GAUGE_ART.scaleScrews} size={0.45} tone="mid" />
  </g>
);

const LAUNCHER = (
  <g key="launcher">
    <Solid paths={LAUNCHER_ART.foot} tone="lo" />
    <Dots points={LAUNCHER_ART.footScrews} size={0.45} tone="mid" />
    <Solid paths={LAUNCHER_ART.block} tone="mid" />
    <Solid paths={LAUNCHER_ART.plate} tone="mid" />
    <Line d={LAUNCHER_ART.arc} tone="lo" />
    <Line d={LAUNCHER_ART.fine} tone="lo" />
    <Line d={LAUNCHER_ART.tens} tone="mid" />
    <Line d={LAUNCHER_ART.thirties} tone="hi" />
    <Dots points={LAUNCHER_ART.plateScrews} size={0.45} tone="mid" />
  </g>
);

const PIVOT = (
  <g key="pivot">
    <Line d={LAUNCHER_ART.pivotRing} tone="mid" />
    <Dots points={LAUNCHER_ART.pivot} size={0.5} tone="hi" />
  </g>
);

const TRAY = (
  <g key="tray">
    <Solid paths={TRAY_ART.puck} tone="lo" />
    <Solid paths={TRAY_ART.collar} tone="mid" />
    <Solid paths={TRAY_ART.post} tone="mid" crease="none" />
    <Solid paths={TRAY_ART.boss} tone="mid" />
    <Solid paths={TRAY_ART.box} tone="mid" />
    <path className="pe-well" d={TRAY_ART.opening} />
    <Line d={TRAY_ART.corner} tone="faint" />
    <path className="pe-sand" d={TRAY_ART.sand} />
    <Dots points={TRAY_ART.grains} size={0.4} tone="lo" />
    <Line d={TRAY_ART.opening} tone="lo" />
    <Dots points={TRAY_ART.screws} size={0.45} tone="mid" />
  </g>
);

const BALL = <Solid key="ball" paths={BALL_ART.ball} tone="hi" className="pe-ball" />;

const SOCKET = (
  <g key="socket">
    <Solid
      paths={GAUGE_ART.socket}
      tone="mid"
      inner={<Line d={GAUGE_ART.socketSeam} tone="faint" />}
    />
    <Solid paths={GAUGE_ART.neck} tone="mid" />
  </g>
);

const GLASS = (
  <Solid key="glass" paths={GAUGE_ART.glass} tone="mid" crease="none" className="pe-glass" />
);

const RULES = <Line key="rules" d={GAUGE_ART.rules} tone="blue" className="pe-rules" />;

const SHINE = <Line key="shine" d={GAUGE_ART.shine} tone="hi" className="pe-shine" />;

const COLLAR = (
  <g key="collar">
    <Solid paths={GAUGE_ART.collar} tone="hi" />
    <Solid paths={GAUGE_ART.collarStem} tone="hi" crease="none" />
    <Solid paths={GAUGE_ART.collarScrew} tone="hi" />
  </g>
);

const CAP = (
  <g key="cap">
    <Solid paths={GAUGE_ART.cap} tone="mid" />
    <Solid paths={GAUGE_ART.capKnob} tone="mid" />
  </g>
);

const LABEL =
  "A spring launcher on a bench. On the left a spring-loaded barrel, set at an angle on a quadrant plate marked in degrees, throws a steel ball in an arc over a backboard printed with a grid of metre squares; a row of flash marks on the board shows where the ball was at equal intervals of time, and the ball lands in a tray of sand at the height it left from. On the right stands a glass column gauge filled in two bands, an orange band for motion energy below and a ruled sky blue band for height energy above. A ring is set on the column at the launch total, and for the whole flight the top of the upper band stays exactly at that ring while the boundary between the bands moves up as the ball rises and down as it falls.";

export function LauncherBenchArt() {
  return (
    <LauncherBenchLive
      label={LABEL}
      base={BASE}
      board={BOARD}
      clamps={CLAMPS}
      shadow={SHADOW}
      scale={SCALE}
      launcher={LAUNCHER}
      pivot={PIVOT}
      tray={TRAY}
      ball={BALL}
      socket={SOCKET}
      glass={GLASS}
      rules={RULES}
      shine={SHINE}
      collar={COLLAR}
      cap={CAP}
    />
  );
}
