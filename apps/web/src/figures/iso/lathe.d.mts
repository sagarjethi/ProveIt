// Types for the vendored lathe.mjs (round parts and prisms on any axis). Hand-written for this repo.
import type { Flat, Point3, Projection, SolidPaths } from "./iso-kit";

export type Vec3 = Point3;

/** An origin, a unit axis and two unit radial directions. A point is (s along a, r from the axis, angle from u toward v). */
export interface Frame {
  o: Vec3;
  a: Vec3;
  u: Vec3;
  v: Vec3;
}

/** A meridian point [s, r]; a third element of 1 marks a smooth knot (no crease, smooth shading). */
export type Knot = [number, number] | [number, number, 0 | 1];

export interface SmoothOptions {
  rows?: number;
  slope?: (s: number) => number;
  radius?: (s: number) => number;
}

export interface LatheOptions {
  steps?: number;
  fill?: "auto" | "hull" | "surface" | "facets";
  hole?: [number, number] | null;
  bevel?: number;
  rims?: "all" | "none" | "first" | "last" | "ends";
  smooth?: boolean | "auto" | SmoothOptions;
  waist?: number;
}

export interface ArcOptions {
  slope?: number;
  steps?: number;
  least?: number;
  inward?: boolean;
  from?: number;
  to?: number;
  trim?: number;
}

export function dot3(a: Vec3, b: Vec3): number;
export function add3(a: Vec3, b: Vec3): Vec3;
export function sub3(a: Vec3, b: Vec3): Vec3;
export function mul3(a: Vec3, k: number): Vec3;
export function len3(a: Vec3): number;
export function unit3(a: Vec3): Vec3;
export function cross3(a: Vec3, b: Vec3): Vec3;
export function lerp3(a: Vec3, b: Vec3, t: number): Vec3;

export function viewOf(P: Projection): Vec3;
export function lightOf(P: Projection): Vec3;
export function scaleOf(P: Projection): number;

export function frameAlong(o: Vec3, a: Vec3): Frame;
export function frameOf(o: Vec3, a: Vec3, u: Vec3, v: Vec3): Frame;
export function pointOf(F: Frame, s: number, r: number, angle: number): Vec3;
export function radialOf(F: Frame, angle: number): Vec3;
export function tangentOf(F: Frame, angle: number): Vec3;
export function stepsFor(radius: number, least?: number, most?: number, scale?: number): number;

export function lathe(meridian: Knot[], F: Frame, P: Projection, options?: LatheOptions): SolidPaths;
export function solidOf(profile: Knot[], F: Frame, P: Projection, options?: LatheOptions): SolidPaths;
export function disc(s0: number, s1: number, r: number, F: Frame, P: Projection, options?: LatheOptions): SolidPaths;
export function ringBand(s0: number, s1: number, rIn: number, rOut: number, F: Frame, P: Projection, options?: LatheOptions): SolidPaths;
/** A prism of a convex [x, y] polygon in the frame's u, v plane, extruded along F.a from s0 to s1. */
export function prismOf(F: Frame, polygon: Array<[number, number]>, s0: number, s1: number, P: Projection): SolidPaths;
export function stadium(r0: number, r1: number, offset: number, steps?: number): Array<[number, number]>;
export function sphereOf(centre: Vec3, r: number, P: Projection, options?: { steps?: number }): SolidPaths;

export function arcOf(F: Frame, s: number, r: number, P: Projection, options?: ArcOptions): string;
export function circleOf(F: Frame, s: number, r: number, P: Projection, steps?: number): string;
export function dotsOf(
  F: Frame,
  s: number,
  r: number,
  count: number,
  P: Projection,
  options?: { phase?: number; slope?: number; least?: number; all?: boolean; fade?: [number, number] | null },
): Array<Flat | [number, number, number]>;
/** Visible axial lines on a round surface (a knurl, ribs). Without `fade` the result is one path string. */
export function ribsOf(
  F: Frame,
  s0: number,
  s1: number,
  r: number,
  count: number,
  P: Projection,
  options?: { phase?: number; twist?: number; least?: number; r1?: number; seams?: boolean | "first" | "last" },
): string;
export function facingOf(F: Frame, angle: number, P: Projection, slope?: number): number;
