import { Billboard, Text } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import fontUrl from "@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-500-normal.woff?url";
import { PALETTE, type PaletteName } from "./palette";
import type { Vec3 } from "./camera";

/** Characters preloaded for in-scene labels, so numbers never flash in. */
const CHARACTERS = "0123456789 +-=×·.,:()°²/%abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

export interface LabelProps {
  readonly children: string | number;
  readonly position: Vec3;
  /** World-unit height of the text. */
  readonly size?: number;
  readonly color?: PaletteName;
  /** 0 hides the label; use it to fade labels with the timeline. */
  readonly opacity?: number;
  /** Face the camera at all times (default). Turn off for labels that lie in a plane of the scene. */
  readonly billboard?: boolean;
  readonly anchorX?: "left" | "center" | "right";
  readonly anchorY?: "top" | "middle" | "bottom";
}

/**
 * A short in-scene label: crisp SDF text in the app's display face. Keep it to a number
 * or a couple of words. Longer or screen-reader-relevant text belongs in the DOM.
 */
export function Label({
  children,
  position,
  size = 0.4,
  color = "chalk",
  opacity = 1,
  billboard = true,
  anchorX = "center",
  anchorY = "middle",
}: LabelProps) {
  // Glyphs are built asynchronously. With on-demand rendering nothing would draw them
  // once they are ready, so ask for a frame when the text has synced.
  const invalidate = useThree((s) => s.invalidate);
  if (opacity <= 0) return null;
  const text = (
    <Text
      font={fontUrl}
      characters={CHARACTERS}
      fontSize={size}
      color={PALETTE[color]}
      fillOpacity={opacity}
      anchorX={anchorX}
      anchorY={anchorY}
      outlineWidth={size * 0.06}
      outlineColor={PALETTE.ground}
      outlineOpacity={opacity * 0.9}
      onSync={() => invalidate()}
    >
      {String(children)}
    </Text>
  );
  return billboard ? (
    <Billboard position={[...position]}>{text}</Billboard>
  ) : (
    <group position={[...position]}>{text}</group>
  );
}
