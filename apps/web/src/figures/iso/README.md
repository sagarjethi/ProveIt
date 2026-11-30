# iso - vendored isometric figure kit

These files are copied from the Anatomy skill, https://github.com/wheresryan22/anatomy (MIT licence, copied 2026-11-30).
The licence text is in `LICENSE` beside this file.
They are the React path of the kit plus the round-parts module, and every crafted SVG figure under `apps/web/src/figures/` builds on them.

## What is here

- `iso-kit.ts` - the core: camera, prisms that stand on the floor, lines on faces, a parts library and the SVG string renderer.
- `iso.css` - the kit's styles and its `--anatomy-*` tokens, defined on `.iso`.
- `react/draw.tsx` - `Solid`, `Line`, `Wire`, `Dots`, `FaceText`, `IsoFigure`, `Plate`.
- `react/live.tsx` - `useReadout`, `useLoop`, `useInView`, `useStillness`, `follow`, `spring`, `Stage`.
- `lathe.mjs` with `lathe.d.mts` - round parts and prisms on any axis: `prismOf`, `sphereOf`, `solidOf`, `lathe`, `disc`, `arcOf` and the vector helpers.

## Changes from upstream

Keep this list current so the kit can be updated by copying the upstream files again and replaying these edits.

- `iso-kit.ts`: non-null assertions and one conditional spread so it passes `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
  The edits are in `extrude` (the optional `bevel`), `ringSeam`, `dotsSvg` and `fadeLineSvg`.
  No behaviour changed.
- `react/live.tsx`: the `"use client"` directive is removed, because this app is a Vite SPA.
  `useLoop` stores the latest tick in an effect instead of during render, and `useInView` observes once per ref, both for the `react-hooks` lint rules.
  `useEased` is removed, because it read a ref during render and no figure needs it.
- `react/draw.tsx`: unchanged.
- `iso.css`: unchanged.
- `lathe.mjs`: a file-level `/* eslint-disable */` and its import now points at `./iso-kit` (the TypeScript core) instead of `./iso-kit.mjs`.
  It stays JavaScript, typed by the hand-written `lathe.d.mts`, which declares only the functions the figures use.
  Add a declaration there before using another export.

## Not vendored

The audit, tube, WebGL and 3D modules, and the Node build scripts, are not copied.
The checks in the skill's `scripts/` folder still run against the dev harness at `/figures.html`.
