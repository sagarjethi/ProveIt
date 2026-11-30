import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, Object3D, type InstancedMesh } from "three";
import { PALETTE } from "../kit";
import { squareCells } from "./model";

const dummy = new Object3D();
const tint = new Color();

export interface GnomonSquareProps {
  readonly n: number;
  /** Side of one block in world units. */
  readonly cell: number;
  /** Gnomon to single out (drawn in vermilion and raised slightly), or 0 for none. */
  readonly highlight?: number;
}

/** The n-by-n square built from L-shaped gnomons, centred on the origin, as one instanced mesh. */
export function GnomonSquare({ n, cell, highlight = 0 }: GnomonSquareProps) {
  const mesh = useRef<InstancedMesh>(null);
  const cells = useMemo(() => squareCells(n), [n]);

  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const half = (n * cell) / 2;
    cells.forEach((c, index) => {
      const lifted = c.k === highlight;
      dummy.position.set(c.i * cell + cell / 2 - half, c.j * cell + cell / 2 - half, lifted ? cell * 0.35 : 0);
      dummy.scale.setScalar(cell * 0.9);
      dummy.updateMatrix();
      target.setMatrixAt(index, dummy.matrix);
      tint.set(lifted ? PALETTE.vermilion : c.k % 2 === 1 ? PALETTE.orange : PALETTE.skyBlue);
      target.setColorAt(index, tint);
    });
    target.count = cells.length;
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
  }, [cells, n, cell, highlight]);

  // Re-create the mesh when n changes so the instance buffer always fits.
  return (
    <instancedMesh key={n} ref={mesh} args={[undefined, undefined, n * n]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.55} />
    </instancedMesh>
  );
}
