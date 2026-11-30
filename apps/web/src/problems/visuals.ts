import type { ProblemId } from "@mathsui/core";
import type { VisualModule } from "../visuals/kit/types";

/**
 * Which problems have a 3D visual, loaded on demand so three.js stays off the gallery.
 * A problem without an entry still gets its page; the stage says the visual is not built yet.
 */
export const VISUALS: Partial<Record<ProblemId, () => Promise<{ default: VisualModule }>>> = {
  "galileo-odd-sum": () => import("../visuals/galileo"),
  "projectile-energy": () => import("../visuals/space-motion/projectile"),
  "codon-pigeonhole": () => import("../visuals/sorter"),
  "molecule-handshake": () => import("../visuals/molecule"),
};

export function hasVisual(id: ProblemId): boolean {
  return id in VISUALS;
}
