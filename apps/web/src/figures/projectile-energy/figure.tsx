import { FigureCard } from "../shared/card";
import { LauncherBenchArt } from "./art";
import { LAUNCHES, launchLabel, launchOf, pushTime, readoutOf, totalEnergy } from "./model";
import "./pe.css";

const list = (items: readonly string[]) =>
  `${items.slice(0, -1).join(", ")} and ${items[items.length - 1] ?? ""}`;

const first = launchOf(0);
const TOTALS = list(LAUNCHES.map((launch) => `${Math.round(totalEnergy(launch))} J`));
const SETTINGS = LAUNCHES.map(launchLabel).join("; ");

/** Fig 5: a spring launcher and an energy gauge, for the claim that a thrown ball's energy is conserved. */
export default function ProjectileEnergyFigure() {
  return (
    <FigureCard
      className="pe-card"
      fig="Fig 5"
      title="Launcher and energy gauge"
      hint="Drag along the flight"
      readout={readoutOf(first, -pushTime(first))}
      keys={[
        { mark: "lit", label: "The ball, with a mark for each flash of the lamp" },
        { mark: "red", label: "Motion energy, the solid band" },
        { mark: "blue", label: "Height energy, the ruled band" },
        { mark: "edge", label: "The ring, set at the launch total" },
      ]}
      caption={`The spring fills the glass column with motion energy up to the ring. From the moment the ball leaves, gravity is the only force on it: as it climbs, motion energy turns into height energy and the boundary between the bands rises, then it all turns back on the way down, and the top never leaves the ring. The bench fires three launches (${SETTINGS}) with totals of ${TOTALS}, and it holds for each one until the sand stops the ball.`}
    >
      <LauncherBenchArt />
    </FigureCard>
  );
}
