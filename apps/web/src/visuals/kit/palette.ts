/**
 * Colour as meaning. One fixed palette for the whole app, based on the Okabe-Ito
 * colour-universal-design set. Scenes pick colours by name, never by free hex value,
 * and always pair a colour with a second cue (shape, pattern or label).
 * The same values are exposed to CSS in `theme/tokens.css`; keep the two in sync.
 */
export const PALETTE = {
  orange: "#E69F00",
  skyBlue: "#56B4E9",
  bluishGreen: "#009E73",
  yellow: "#F0E442",
  blue: "#0072B2",
  vermilion: "#D55E00",
  reddishPurple: "#CC79A7",
  /** Neutral foreground: labels, outlines, rulers. */
  chalk: "#EDE8DB",
  /** Neutral de-emphasised objects: ghosts, guides, inactive items. */
  slate: "#5A6689",
  /** Scene background; matches the page ground so the canvas has no visible edge. */
  ground: "#12172A",
} as const;

export type PaletteName = keyof typeof PALETTE;

export function color(name: PaletteName): string {
  return PALETTE[name];
}
