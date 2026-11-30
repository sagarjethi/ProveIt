import type { ComponentType } from "react";
import type { ProblemId } from "@mathsui/core";

/**
 * The crafted SVG figure for each problem, for the gallery and the top of the problem page.
 * Each entry is a dynamic import, so a figure is its own chunk and none of them pull in three.js.
 */
export const FIGURES: Partial<Record<ProblemId, () => Promise<{ default: ComponentType }>>> = {
  "galileo-odd-sum": () => import("./galileo-odd-sum/figure"),
  "projectile-energy": () => import("./projectile-energy/figure"),
};
