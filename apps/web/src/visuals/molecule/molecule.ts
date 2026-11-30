/**
 * Molecules as multigraphs: a bond of order 2 is two bond ends at each of its atoms.
 * Pure data and maths, no React or three.js.
 */
import type { PaletteName, Vec3 } from "../kit";
import { seeded } from "../sorter/code";

export type Element = "H" | "C" | "N" | "O" | "Cl" | "X";
export type BondOrder = 1 | 2 | 3;

export interface Atom {
  readonly id: number;
  readonly element: Element;
  readonly position: Vec3;
}

export interface Bond {
  readonly a: number;
  readonly b: number;
  readonly order: BondOrder;
}

export interface Molecule {
  readonly atoms: readonly Atom[];
  readonly bonds: readonly Bond[];
}

export const ELEMENT_COLOR: Record<Element, PaletteName> = {
  H: "chalk",
  C: "slate",
  N: "blue",
  O: "vermilion",
  Cl: "bluishGreen",
  X: "reddishPurple",
};

export const ELEMENT_RADIUS: Record<Element, number> = { H: 0.22, C: 0.34, N: 0.32, O: 0.32, Cl: 0.38, X: 0.3 };

/** Bond ends at each atom: the sum of the orders of its bonds. */
export function bondEnds(molecule: Molecule): Map<number, number> {
  const ends = new Map<number, number>(molecule.atoms.map((atom) => [atom.id, 0]));
  for (const bond of molecule.bonds) {
    ends.set(bond.a, (ends.get(bond.a) ?? 0) + bond.order);
    ends.set(bond.b, (ends.get(bond.b) ?? 0) + bond.order);
  }
  return ends;
}

export function oddAtoms(molecule: Molecule): number[] {
  return [...bondEnds(molecule)].filter(([, n]) => n % 2 === 1).map(([id]) => id);
}

/** Total bond ends: always 2 x (sum of bond orders). */
export function totalEnds(molecule: Molecule): number {
  return molecule.bonds.reduce((sum, bond) => sum + 2 * bond.order, 0);
}

/** Pairs up odd atoms in order, for the "pair" beat. Always succeeds because the count is even. */
export function pairs(ids: readonly number[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < ids.length; i += 2) out.push([ids[i] as number, ids[i + 1] as number]);
  return out;
}

export const METHANOL: Molecule = {
  atoms: [
    { id: 0, element: "C", position: [-0.45, 0, 0] },
    { id: 1, element: "O", position: [0.95, 0.1, 0] },
    { id: 2, element: "H", position: [-0.9, 1.0, 0.1] },
    // Spread so no hydrogen hides behind another from the default front camera.
    { id: 3, element: "H", position: [-0.7, -0.95, 0.55] },
    { id: 4, element: "H", position: [-1.45, -0.25, -0.5] },
    { id: 5, element: "H", position: [1.4, 0.95, 0.2] },
  ],
  bonds: [
    { a: 0, b: 1, order: 1 },
    { a: 0, b: 2, order: 1 },
    { a: 0, b: 3, order: 1 },
    { a: 0, b: 4, order: 1 },
    { a: 1, b: 5, order: 1 },
  ],
};

const ELEMENTS: Element[] = ["H", "C", "N", "O", "Cl", "X"];

function direction(next: () => number): Vec3 {
  const z = next() * 2 - 1;
  const t = next() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(t), z, r * Math.sin(t)];
}

/** A random molecule: a tree grown outward, plus a few ring bonds and multiple bonds. */
export function randomMolecule(seed: number, size?: number): Molecule {
  const next = seeded(seed);
  const n = size ?? 4 + Math.floor(next() * 7);
  const atoms: Atom[] = [{ id: 0, element: ELEMENTS[1 + Math.floor(next() * 5)] as Element, position: [0, 0, 0] }];
  const bonds: Bond[] = [];
  for (let id = 1; id < n; id++) {
    const parent = atoms[Math.floor(next() * atoms.length)] as Atom;
    let position: Vec3 = parent.position;
    for (let attempt = 0; attempt < 12; attempt++) {
      const d = direction(next);
      const candidate: Vec3 = [parent.position[0] + d[0] * 0.95, parent.position[1] + d[1] * 0.95, parent.position[2] + d[2] * 0.95];
      const clear = atoms.every((a) => Math.hypot(a.position[0] - candidate[0], a.position[1] - candidate[1], a.position[2] - candidate[2]) > 0.7);
      position = candidate;
      if (clear) break;
    }
    atoms.push({ id, element: ELEMENTS[Math.floor(next() * ELEMENTS.length)] as Element, position });
    const roll = next();
    bonds.push({ a: parent.id, b: id, order: roll < 0.7 ? 1 : roll < 0.92 ? 2 : 3 });
  }
  for (let extra = Math.floor(next() * 3); extra > 0; extra--) {
    const a = Math.floor(next() * n);
    const b = Math.floor(next() * n);
    if (a !== b && !bonds.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))) bonds.push({ a, b, order: 1 });
  }
  return { atoms, bonds };
}

/** Centre a molecule on the origin. */
export function centred(molecule: Molecule): Molecule {
  const n = molecule.atoms.length || 1;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const a of molecule.atoms) {
    cx += a.position[0] / n;
    cy += a.position[1] / n;
    cz += a.position[2] / n;
  }
  return {
    atoms: molecule.atoms.map((a) => ({ ...a, position: [a.position[0] - cx, a.position[1] - cy, a.position[2] - cz] as Vec3 })),
    bonds: molecule.bonds,
  };
}

/** Add, upgrade or remove a bond between two atoms: none -> 1 -> 2 -> 3 -> none. */
export function cycleBond(molecule: Molecule, a: number, b: number): Molecule {
  if (a === b) return molecule;
  const index = molecule.bonds.findIndex((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (index < 0) return { ...molecule, bonds: [...molecule.bonds, { a, b, order: 1 }] };
  const bond = molecule.bonds[index] as Bond;
  const bonds = [...molecule.bonds];
  if (bond.order === 3) bonds.splice(index, 1);
  else bonds[index] = { ...bond, order: (bond.order + 1) as BondOrder };
  return { ...molecule, bonds };
}

/** Add an atom bonded (single) to `to`, placed in the emptiest direction around it. */
export function addAtom(molecule: Molecule, element: Element, to: number | undefined, seed: number): Molecule {
  const id = molecule.atoms.reduce((m, a) => Math.max(m, a.id), -1) + 1;
  const anchor = molecule.atoms.find((a) => a.id === to);
  const next = seeded(seed);
  let best: Vec3 = [0, 0, 0];
  let bestClearance = -1;
  const origin = anchor?.position ?? [0, 0, 0];
  for (let i = 0; i < 24; i++) {
    const d = direction(next);
    const p: Vec3 = [origin[0] + d[0] * 1, origin[1] + d[1] * 1, origin[2] + d[2] * 1];
    const clearance = Math.min(99, ...molecule.atoms.map((a) => Math.hypot(a.position[0] - p[0], a.position[1] - p[1], a.position[2] - p[2])));
    if (clearance > bestClearance) {
      bestClearance = clearance;
      best = p;
    }
  }
  const atoms = [...molecule.atoms, { id, element, position: best }];
  const bonds = anchor ? [...molecule.bonds, { a: anchor.id, b: id, order: 1 as const }] : molecule.bonds;
  return { atoms, bonds };
}

export function removeAtom(molecule: Molecule, id: number): Molecule {
  return {
    atoms: molecule.atoms.filter((a) => a.id !== id),
    bonds: molecule.bonds.filter((b) => b.a !== id && b.b !== id),
  };
}
