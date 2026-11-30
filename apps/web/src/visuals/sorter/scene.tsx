import { useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { Edges } from "@react-three/drei";
import { Color, Object3D, type InstancedMesh } from "three";
import { Label, PALETTE, type PaletteName, type Vec3 } from "../kit";

/** Layout constants shared by every sorter scene. */
export const CUBE = 0.42;
export const STEP = 0.47;
const BIN_SPACING_X = 1.55;
const BIN_SPACING_Z = 1.7;

export function binColumns(boxes: number): number {
  return Math.min(7, Math.max(1, Math.ceil(Math.sqrt(boxes * 2))));
}

/** Centre of box `index` on the floor, for a grid of `boxes` boxes. */
export function binPosition(index: number, boxes: number): Vec3 {
  const cols = binColumns(boxes);
  const rows = Math.ceil(boxes / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  return [(col - (cols - 1) / 2) * BIN_SPACING_X, 0, (row - (rows - 1) / 2) * BIN_SPACING_Z];
}

/** Where an item sits when it is level `level` of box `box`. */
export function slotPosition(box: number, level: number, boxes: number): Vec3 {
  const [x, , z] = binPosition(box, boxes);
  return [x, CUBE / 2 + 0.04 + level * STEP, z];
}

export interface Item {
  readonly position: Vec3;
  readonly color: PaletteName;
  /** 0 hides the item. */
  readonly scale: number;
}

const dummy = new Object3D();
const tint = new Color();

/** All items as one instanced mesh: a single draw call however many cubes there are. */
export function Items({ items }: { readonly items: readonly Item[] }) {
  const ref = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const capacity = Math.max(1, items.length);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, i) => {
      dummy.position.set(...item.position);
      dummy.scale.setScalar(Math.max(item.scale, 1e-4));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.set(PALETTE[item.color]));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [items, invalidate]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, capacity]} key={capacity}>
      <boxGeometry args={[CUBE, CUBE, CUBE]} />
      <meshStandardMaterial roughness={0.55} metalness={0.05} />
    </instancedMesh>
  );
}

export interface BinsProps {
  readonly boxes: number;
  readonly labels?: readonly string[];
  /** 0 hides the bins, 1 shows them fully. */
  readonly reveal?: number;
  /** Draw a see-through capacity column this many items tall on every box. */
  readonly lid?: number;
  readonly lidOpacity?: number;
  /** Boxes to highlight (for example the ones holding the most items). */
  readonly highlight?: ReadonlySet<number>;
  readonly onPick?: (box: number) => void;
}

/** Floor tiles for the boxes, optional labels, optional translucent lids. */
export function Bins({ boxes, labels, reveal = 1, lid, lidOpacity = 0.35, highlight, onPick }: BinsProps) {
  const indices = useMemo(() => Array.from({ length: boxes }, (_, i) => i), [boxes]);
  if (reveal <= 0) return null;
  return (
    <group>
      {indices.map((i) => {
        const [x, , z] = binPosition(i, boxes);
        const hot = highlight?.has(i) ?? false;
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh
              position={[0, 0.01, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={reveal}
              {...(onPick ? { onClick: (e: { stopPropagation(): void }) => (e.stopPropagation(), onPick(i)) } : {})}
            >
              <planeGeometry args={[1.15, 1.15]} />
              <meshStandardMaterial
                color={hot ? PALETTE.vermilion : PALETTE.slate}
                transparent
                opacity={(hot ? 0.75 : 0.45) * reveal}
              />
            </mesh>
            {lid !== undefined && lid > 0 ? (
              <mesh position={[0, 0.04 + (lid * STEP) / 2, 0]}>
                <boxGeometry args={[0.62, lid * STEP, 0.62]} />
                <meshStandardMaterial color={PALETTE.yellow} transparent opacity={0.07 * reveal * (lidOpacity / 0.35)} depthWrite={false} />
                <Edges color={PALETTE.yellow} transparent opacity={Math.min(1, 1.6 * lidOpacity) * reveal} />
              </mesh>
            ) : null}
            {labels?.[i] ? (
              <Label position={[0, 0.02, 0.78]} size={0.3} color={hot ? "vermilion" : "chalk"} opacity={reveal}>
                {labels[i]}
              </Label>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}
