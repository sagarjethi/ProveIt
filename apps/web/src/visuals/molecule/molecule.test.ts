import { describe, expect, it } from "vitest";
import { METHANOL, addAtom, bondEnds, cycleBond, oddAtoms, randomMolecule, totalEnds } from "./molecule";

describe("molecule handshake", () => {
  it("methanol has four odd atoms (the hydrogens)", () => {
    expect(oddAtoms(METHANOL)).toEqual([2, 3, 4, 5]);
    expect(bondEnds(METHANOL).get(0)).toBe(4);
    expect(totalEnds(METHANOL)).toBe(10);
  });

  it("every random molecule has an even number of odd atoms", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const m = randomMolecule(seed);
      expect(oddAtoms(m).length % 2).toBe(0);
      const sum = [...bondEnds(m).values()].reduce((a, b) => a + b, 0);
      expect(sum).toBe(totalEnds(m));
    }
  });

  it("changing one bond changes the odd count by 0 or 2", () => {
    let m = METHANOL;
    for (let step = 0; step < 50; step++) {
      const before = oddAtoms(m).length;
      m = step % 5 === 0 ? addAtom(m, "X", step % m.atoms.length, step) : cycleBond(m, step % m.atoms.length, (step * 7 + 1) % m.atoms.length);
      expect([0, 2]).toContain(Math.abs(oddAtoms(m).length - before));
    }
  });
});
