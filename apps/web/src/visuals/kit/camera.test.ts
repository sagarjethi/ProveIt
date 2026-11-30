import { describe, expect, it } from "vitest";
import { cameraAt, type CameraShot } from "./camera";

const shots: CameraShot[] = [
  { at: 0, position: [10, 0, 0], target: [0, 0, 0] },
  { at: 2, position: [10, 0, 0], target: [0, 0, 0] },
  { at: 6, position: [0, 0, 10], target: [0, 0, 0] },
];

const close = (a: readonly number[], b: readonly number[]) =>
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i] as number, 6));

describe("cameraAt", () => {
  it("holds before the first shot, between repeated shots and after the last", () => {
    close(cameraAt(shots, -1).position, [10, 0, 0]);
    close(cameraAt(shots, 1).position, [10, 0, 0]);
    close(cameraAt(shots, 99).position, [0, 0, 10]);
  });

  it("swings on an arc, keeping its distance from the target", () => {
    const mid = cameraAt(shots, 4).position;
    expect(Math.hypot(...mid)).toBeCloseTo(10, 6);
    close(mid, [10 * Math.SQRT1_2, 0, 10 * Math.SQRT1_2]);
  });

  it("lands exactly on each keyframe", () => {
    close(cameraAt(shots, 2).position, [10, 0, 0]);
    close(cameraAt(shots, 6).position, [0, 0, 10]);
  });

  it("cuts at the midpoint when asked", () => {
    close(cameraAt(shots, 3.9, { cut: true }).position, [10, 0, 0]);
    close(cameraAt(shots, 4.1, { cut: true }).position, [0, 0, 10]);
  });

  it("takes the short way round", () => {
    const wrap: CameraShot[] = [
      { at: 0, position: [-1, 0, -10], target: [0, 0, 0] },
      { at: 1, position: [1, 0, -10], target: [0, 0, 0] },
    ];
    expect(cameraAt(wrap, 0.5).position[2]).toBeLessThan(-9.9);
  });

  it("blends how much a shot depends on a wide stage", () => {
    const mixed: CameraShot[] = [
      { at: 0, position: [0, 0, 10], target: [0, 0, 0], wide: 0 },
      { at: 2, position: [0, 0, 10], target: [0, 0, 0] },
    ];
    expect(cameraAt(mixed, 0).wide).toBe(0);
    expect(cameraAt(mixed, 1).wide).toBeCloseTo(0.5);
    expect(cameraAt(mixed, 5).wide).toBe(1);
  });

  it("rejects empty and unordered paths", () => {
    expect(() => cameraAt([], 0)).toThrow();
    expect(() => cameraAt([shots[2] as CameraShot, shots[0] as CameraShot], 0)).toThrow(/ordered/);
  });
});
