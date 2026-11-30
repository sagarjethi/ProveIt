import { useMemo } from "react";
import { Line } from "@react-three/drei";
import { Quaternion, Vector3 } from "three";
import { Label, PALETTE, type PaletteName, type Vec3 } from "../kit";
import { ELEMENT_COLOR, ELEMENT_RADIUS, bondEnds, type Molecule } from "./molecule";

const UP = new Vector3(0, 1, 0);

/** A cylinder from `a` to `b`. */
function Stick({ a, b, radius, color, opacity = 1 }: { a: Vec3; b: Vec3; radius: number; color: PaletteName; opacity?: number }) {
  const { position, quaternion, length } = useMemo(() => {
    const va = new Vector3(...a);
    const vb = new Vector3(...b);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    return {
      position: va.add(vb).multiplyScalar(0.5),
      quaternion: new Quaternion().setFromUnitVectors(UP, len > 0 ? dir.normalize() : UP),
      length: len,
    };
  }, [a, b]);
  if (length <= 1e-4 || opacity <= 0) return null;
  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[radius, radius, length, 10]} />
      <meshStandardMaterial color={PALETTE[color]} transparent={opacity < 1} opacity={opacity} roughness={0.6} />
    </mesh>
  );
}

const add = (p: Vec3, q: Vec3): Vec3 => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const scale = (p: Vec3, k: number): Vec3 => [p[0] * k, p[1] * k, p[2] * k];
const mix = (p: Vec3, q: Vec3, k: number): Vec3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];

/** A unit vector perpendicular to `d`, used to draw double and triple bonds side by side. */
function perpendicular(d: Vec3): Vec3 {
  const v = new Vector3(...d).normalize();
  const helper = Math.abs(v.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const p = v.clone().cross(helper).normalize();
  return [p.x, p.y, p.z];
}

export interface MoleculeViewProps {
  readonly molecule: Molecule;
  readonly offset?: Vec3;
  /** 0..1: atoms pop in, then bonds grow. */
  readonly build?: number;
  /** 0..1: bond-end counts and odd rings fade in. */
  readonly count?: number;
  /** 0..1: every bond is cut in the middle and its halves pull apart. */
  readonly snip?: number;
  /** 0..1: dashed arcs pair up the odd atoms. */
  readonly pair?: number;
  readonly pairs?: ReadonlyArray<readonly [number, number]>;
  readonly selected?: number | undefined;
  readonly showCounts?: boolean;
  readonly onAtomClick?: (id: number) => void;
  readonly size?: number;
}

/** Atoms as spheres coloured by element, bonds as sticks (one per order), odd atoms ringed. */
export function MoleculeView({
  molecule,
  offset = [0, 0, 0],
  build = 1,
  count = 0,
  snip = 0,
  pair = 0,
  pairs = [],
  selected,
  onAtomClick,
  size = 1,
}: MoleculeViewProps) {
  const ends = useMemo(() => bondEnds(molecule), [molecule]);
  const byId = useMemo(() => new Map(molecule.atoms.map((a) => [a.id, a])), [molecule]);
  const n = molecule.atoms.length;
  const atomGrow = Math.min(1, build * 2);
  const bondGrow = Math.max(0, build * 2 - 1);

  return (
    <group position={[...offset]} scale={size}>
      {molecule.atoms.map((atom, i) => {
        const grown = Math.max(0, Math.min(1, atomGrow * (n + 2) - i));
        // Atoms still to come show as faint ghosts, so the first frame previews the molecule.
        const ghost = grown < 0.3;
        const k = ghost ? 0.3 : grown;
        const odd = (ends.get(atom.id) ?? 0) % 2 === 1;
        const r = ELEMENT_RADIUS[atom.element];
        return (
          <group key={atom.id} position={[...atom.position]}>
            <mesh
              scale={Math.max(k, 1e-4)}
              {...(onAtomClick ? { onClick: (e: { stopPropagation(): void }) => (e.stopPropagation(), onAtomClick(atom.id)) } : {})}
            >
              <sphereGeometry args={[r, 24, 16]} />
              <meshStandardMaterial
                color={ghost ? PALETTE.slate : PALETTE[ELEMENT_COLOR[atom.element]]}
                emissive={selected === atom.id ? PALETTE.skyBlue : "#000000"}
                emissiveIntensity={selected === atom.id ? 0.6 : 0}
                roughness={0.45}
              />
            </mesh>
            {odd && count > 0 ? (
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={count}>
                <torusGeometry args={[r + 0.12, 0.035, 8, 32]} />
                <meshStandardMaterial color={PALETTE.yellow} emissive={PALETTE.yellow} emissiveIntensity={0.35} />
              </mesh>
            ) : null}
            {count > 0 ? (
              <Label position={[0, r + 0.32, 0]} size={0.26} color={odd ? "yellow" : "chalk"} opacity={count}>
                {ends.get(atom.id) ?? 0}
              </Label>
            ) : null}
          </group>
        );
      })}

      {bondGrow > 0
        ? molecule.bonds.flatMap((bond, bi) => {
            const a = byId.get(bond.a);
            const b = byId.get(bond.b);
            if (!a || !b) return [];
            const dir: Vec3 = [b.position[0] - a.position[0], b.position[1] - a.position[1], b.position[2] - a.position[2]];
            const side = perpendicular(dir);
            const grow = Math.max(0, Math.min(1, bondGrow * (molecule.bonds.length + 1) - bi));
            const gap = 0.18 * snip;
            return Array.from({ length: bond.order }, (_, k) => {
              const shift = scale(side, (k - (bond.order - 1) / 2) * 0.11);
              const pa = add(a.position, shift);
              const pb = add(b.position, shift);
              const mid = mix(pa, pb, 0.5);
              const endA = mix(pa, mid, grow * (1 - gap / Math.max(0.01, Math.hypot(...dir) / 2)));
              const endB = mix(pb, mid, grow * (1 - gap / Math.max(0.01, Math.hypot(...dir) / 2)));
              const color: PaletteName = snip > 0 ? "orange" : "chalk";
              return [
                <Stick key={`${bi}-${k}-a`} a={pa} b={endA} radius={0.045} color={color} />,
                <Stick key={`${bi}-${k}-b`} a={pb} b={endB} radius={0.045} color={color} />,
              ];
            });
          })
        : null}

      {pair > 0
        ? pairs.map(([x, y]) => {
            const a = byId.get(x);
            const b = byId.get(y);
            if (!a || !b) return null;
            const lift: Vec3 = [0, 0.9, 0];
            const mid = add(mix(a.position, b.position, 0.5), lift);
            const points: Vec3[] = Array.from({ length: 17 }, (_, i) => {
              const t = (i / 16) * pair;
              const p = mix(mix(a.position, mid, t), mix(mid, b.position, t), t);
              return p;
            });
            return (
              <Line key={`${x}-${y}`} points={points.map((p) => [...p] as [number, number, number])} color={PALETTE.yellow} lineWidth={2} dashed dashSize={0.12} gapSize={0.08} />
            );
          })
        : null}
    </group>
  );
}
