# Visualization and interactive design research

Date: 2026-11-30.
Scope: libraries, assets, prior art, per-problem designs, level-config schemas and performance for a local web app where people explore a math-and-science claim in 3D and then watch AI agents prove it in Lean 4.
Audience (revised during research): a general audience of curious adults, students and engineers, not children specifically.
The target feel is cinematic, explanatory 3D in the spirit of 3Blue1Brown, Reducible, Primer, Bartosz Ciechanowski's interactive articles and PhET.
Video output is out of scope.
Citations use `[Sn]` and resolve in the Sources section at the end.
Anything not confirmed against a primary source is marked UNVERIFIED.

## Summary (recommendations first)

1. Build on React Three Fiber v9 (`@react-three/fiber` 9.8.2) with React 19, drei 10.7.9 and three.js r187 (0.187.0), all MIT [S1][S2][S3].
   R3F's docs say it has no overhead versus plain three.js and that anything that works in three.js works in R3F [S12].
   For a small team building several scenes that share UI, state and components, the declarative component model is the faster path, and plain three.js stays reachable underneath for hot loops.
2. Every problem page has three modes in a fixed order: Explain (a scrubbable cinematic sequence), Play (a free sandbox), and Break it (an adversarial hunt for a counterexample that always fails), followed by Watch the proof (Lean).
   The last screen always says in plain words that the examples were only examples and that the Lean proof is what covers every case.
3. Drive Explain sequences with a paused GSAP timeline (gsap 3.15.1), scrubbed through `progress()`/`seek()` and navigated by named labels [S7][S53].
   GSAP is free for commercial use under its Standard "no charge" licence, but that licence is not an OSI open-source licence and prohibits use in no-code animation builders that compete with Webflow [S8].
   Our app is not an animation builder, so this restriction should not apply, but record the decision (see Open questions).
4. Do not adopt Theatre.js as a core dependency for the hackathon.
   Its core is Apache-2.0 and its studio editor is AGPL-3.0 (dev-time only), but the last npm release is 0.7.2 from 2024-05-19 and the README says development has temporarily moved to a private repo for 1.0 [S54][S55].
5. Do not use a physics engine for the five starter problems.
   Falling and projectile motion have exact closed forms, which makes every frame deterministic, scrubbable and identical to the math the Lean statement uses.
   Rapier (Apache-2.0) is the fallback if a later problem needs collisions, but its compat build is about 1.65 MB gzip because it inlines the WASM [S5][S20].
6. Collapse the planned engines to four reusable engines: Number Blocks, Sorter, Graph/Molecule, and Space-and-Motion (geometry plus analytic kinematics).
   Build one custom showcase: Galileo's ramp, which morphs falling-ball strobe distances into L-shaped gnomons and then into a square.
7. Visual language: minimal geometric shapes on a dark ground, a fixed colour-as-meaning palette (Okabe-Ito based) with a second cue such as shape, pattern or label for every colour [S43][S44], and on-screen words colour-matched to the objects they name, as Ciechanowski does [S57].
8. An LLM fills a small per-engine JSON level config validated by Zod 4, exported to JSON Schema for Claude structured outputs [S41][S42].
   Claude structured outputs do not enforce numeric `minimum`/`maximum`, so ranges must be checked locally after generation [S41].
9. Render with `WebGLRenderer` (R3F default), use on-demand rendering (`frameloop="demand"`), instancing and adaptive DPR [S13].
   Treat WebGPU as optional: three.js's own manual still calls `WebGPURenderer` experimental, and WebGPU is not Baseline across browsers [S17][S19].

## Libraries table

Versions are the npm `latest` dist-tag checked on 2026-11-30.
Gzip sizes were measured by downloading the files from jsDelivr and running `gzip -9`, so they are approximate and before tree-shaking [S20].

| Library | Version (release date) | Licence | Size notes | Verdict |
|---|---|---|---|---|
| three | 0.187.0 (2026-10-30) [S1] | MIT [S1] | `three.module.min.js` about 89 KB gzip plus the `three.core.min.js` it imports, about 105 KB gzip, so about 195 KB for the WebGL path; `three.webgpu.min.js` about 123 KB gzip [S20] | Use. |
| @react-three/fiber | 9.8.2 (2026-10-14) [S2] | MIT [S2] | Peer deps: `react >=19 <19.4`, `three >=0.156` [S2] | Use. Pin React to 19.0-19.3. |
| @react-three/drei | 10.7.9 (2026-09-25) [S3] | MIT [S3] | Tree-shakeable helpers | Use: `Text`, `Instances`, `Stars`, `Sky`, `CameraControls`, `PerformanceMonitor`, `Html` [S14][S15][S16][S13]. |
| gsap | 3.15.1 (2026-11-04) [S7] | GSAP Standard "no charge" licence, not OSI [S7][S8] | `gsap.min.js` about 28 KB gzip [S20] | Use for scrubbable timelines (labels, `seek`, `progress`, `timeScale`) [S53]. |
| @theatre/core, @theatre/r3f | 0.7.2 (2024-05-19) [S54] | Apache-2.0 (core, r3f); `@theatre/studio` AGPL-3.0-only, dev-time only per README [S54][S55] | Not measured | Skip for now; stale public releases, 1.0 developed privately [S55]. |
| camera-controls | 3.1.2 (2025-11-17) [S56] | MIT [S56] | Small | Use (via drei `CameraControls`) for scripted camera moves that hand off to free orbit. UNVERIFIED: drei wraps this package; confirm in drei docs before relying on it. |
| @react-three/rapier | 2.2.0 (2025-11-03) [S4] | MIT (repo LICENSE) [S4] | Depends on `@dimforge/rapier3d-compat` [S4] | Skip for the starter set. |
| @dimforge/rapier3d-compat | 0.21.0 (2026-09-25) [S5] | Apache-2.0 [S5] | `rapier.mjs` 4.3 MB raw, about 1.65 MB gzip (WASM inlined) [S20] | Fallback only. |
| cannon-es | 0.20.0 (2022-08-12) [S6] | MIT [S6] | About 75 KB gzip [S20] | Skip; no release since 2022 [S6]. |
| troika-three-text | 0.54.0 (2026-11-25) [S11] | MIT [S11] | About 59 KB gzip [S20] | Use indirectly via drei `Text`, which is built on troika and renders SDF text [S14]. |
| leva | 0.10.1 (2025-10-31) [S9] | MIT [S9] | Small | Dev-only tuning panel; build the user-facing controls ourselves. |
| zustand | 5.1.0 (2026-11-06) [S10] | MIT [S10] | Vanilla store about 0.4 KB gzip [S20] | Use for mode, timeline position and sandbox state. |
| zod | 4.6.7 [S58] | MIT [S58] | n/a | Use for level-config validation and `z.toJSONSchema()` [S42]. |
| manim-web | 0.42.0 (2026-11-15) [S35] | MIT [S35] | Not measured | Watch, do not depend: TypeScript port of Manim with a scrub player and molecule modules, renders through three.js [S35]; a young single-maintainer project (530 GitHub stars at check time) [S35]. |
| @motion-canvas/core | 3.17.2 (2024-12-14) [S52] | MIT [S52] | n/a | Skip: built for vector animations synced to voice-over with an editor, not live 3D interaction [S59]. |
| mathbox | 2.3.2-rc1 (2023-05-05) [S60] | MIT [S60] | n/a | Skip: presentation-quality math on three.js, but last release 2023 and an rc tag [S60]. |
| @react-three/a11y | 3.0.0 (2022-05-15) [S50] | MIT [S50] | n/a | Skip; no npm release since 2022. Put accessibility in a parallel DOM instead (see Per-problem designs). |

### R3F versus plain three.js

Recommendation: R3F.
R3F is a React renderer for three.js, components map one to one to three.js classes, and its docs claim no overhead [S12].
It shares React state and UI with the rest of the app, which matters here because every page combines a 3D canvas, a scrubber, sliders, claim text and the Lean panel.
The R3F ecosystem already covers the needs listed above (drei, zustand, leva, physics bindings) [S12].
Plain three.js remains the better choice only for a single self-contained showcase where nothing else on the page reacts to its state.

### Scripted, scrubbable 3D motion plus free interaction

The requirement is a sequence that can be played, paused, scrubbed and jumped by chapter, and that hands the same scene to the user for free play.
Pattern: keep the scene state a pure function of the timeline position `t` plus sandbox parameters, and drive `t` from a paused GSAP timeline.
GSAP timelines expose `seek()` (jump to a time or label without changing paused state), `progress()` (0 to 1 playhead), `addLabel()`, `tweenTo()` and `timeScale()` [S53], which map directly to a scrubber, chapter buttons and a speed control.
Manim's model is the reference for what each beat does: transforms that turn one object into another and 3D camera moves such as `move_camera` and ambient rotation, with some objects fixed in frame as overlays [S61][S62].
manim-web brings that model to the browser with a scrub player [S35], but adopting it would mean two scene graphs, so borrow its vocabulary rather than the library.
Theatre.js offers a sequence editor, dope sheet and graph editor for hand-keyframing three.js scenes [S54], which would help a motion designer, but see the maintenance risk above.

### Text, molecules and sky

- Labels: drei `Text` uses troika SDF text, suspends while loading, and should be given a `font` URL and a `characters` set to avoid a flash of unstyled text [S14].
  Use DOM overlays (drei `Html`) for long or screen-reader-relevant text, and SDF text only for short labels that live in the scene.
- Molecules: draw atoms as one instanced sphere mesh and bonds as one instanced cylinder mesh, which turns hundreds of objects into two draw calls [S16][S13].
  drei `Instances` gives per-instance colour, position and pointer events at some CPU cost; raw `InstancedMesh` is the choice for very large counts [S16].
  R3F's guide suggests keeping mesh counts to a few hundred or less and reusing geometries and materials [S13].
- Sky: drei `Stars` is a shader-based starfield with props such as `radius`, `depth`, `count`, `factor` and `fade` [S15]; drei also provides `Sky` [S15].
  For parallax, the target star and the background stars must be separate objects, because the effect is the near star shifting against the far field.

## Assets table

With a geometric, 3Blue1Brown-like visual style, most scenes need no imported models.
Imported props are optional dressing (a telescope, a cannon, a planet), and characters are not needed.

| Source | Licence | Attribution | Formats and animation | Use here |
|---|---|---|---|---|
| Kenney.nl | CC0 for all game assets on the asset pages [S21] | Not required [S21] | Example pack "Animated Characters Protagonists": FBX and glTF, animated, CC0 [S22]; "Mini Characters": CC0, animated, 40 files, formats not listed on page [S23] | Safe default for props. |
| Quaternius | Each kit is CC0 or the QAL licence; QAL forbids direct reselling; licence is stated per kit and in a .txt in the download [S24] | Not necessary [S24] | FAQ mentions .blend and FBX [S24]; Universal Animation Library: 120+ animations, OBJ/FBX/glTF, CC0, per its pack page as reported by search (pack page not fetched directly, UNVERIFIED) [S25] | Safe after checking each kit's .txt for CC0 versus QAL. |
| Poly Pizza | Per-model licence; the example model page shows "Creative Commons Attribution" and "OBJ/GLTF format" [S27]; the search UI has a Licence filter [S28] | Required for CC-BY models (standard CC-BY condition); exact wording per model | glTF per model [S27] | Use only with an attribution file; prefer CC0-filtered results. The site-wide mix of CC0 versus CC-BY was not confirmed on a primary page (UNVERIFIED). |

Rule for the public repo: keep an `ASSETS.md` listing each file, source URL, licence and author, even for CC0.

## Prior-art patterns

### What the reference explainers do

- 3Blue1Brown (Grant Sanderson): animations are made with his open-source Python library Manim, as individual clips edited together later [S63][S34].
  His stated principles include "Concrete before abstract", asking what picture could elucidate a topic, "Every movement on the screen should be deliberate", and treating definitions as an ending point rather than a starting point [S63].
- Reducible: all video code is public and built on Manim, first 3b1b's version and later Manim Community Edition [S64].
- Primer (Justin Helps): the public PrimerTools code is C# built on Godot (`using Godot;` in `PrimerConfig.cs`) and includes an animation-sequence system, camera tools and a graph module [S65].
  The author says it is not designed to be usable by others [S65].
- Bartosz Ciechanowski (ciechanow.ski): articles are hand-written JavaScript on raw WebGL and canvas 2D with no framework, as seen in the page scripts (for example `getContext('experimental-webgl', ...)` in the Moon article) [S57].
  Every figure is a live demo you can drag to change the view and drive with a slider, often time [S57].
  The prose uses colour classes (`c0` to `c4`) so words in the text share the colour of the object they name [S57].
- PhET: the "implicit scaffolding" framework guides learners through affordances, constraints, cueing and feedback designed into the simulation instead of written instructions, while preserving the learner's agency [S29].
  PhET's accessibility work adds keyboard navigation, a parallel-DOM "interactive description" for screen readers, sonification and voicing [S30].
- Bret Victor: "Explorable Explanations" argues for reactive documents, explorable examples and contextual information, and says "The reader is not forced to interact in order to learn" [S31].
  "Up and Down the Ladder of Abstraction" recommends abstracting over a variable to see all its values at once, then stepping down to one concrete case to explain the pattern [S32].
- Nicky Case: hook then build then conclude, teach mechanics one at a time before combining, let people generate their own data, and end in a sandbox that needs everything learned [S33].
- Brilliant: has a hand-built game engine whose APIs were made more LLM-friendly; humans own the learning objective and "aha moment", the AI only implements, and every generated problem gets several rounds of human review [S37].
- Polypad (now under Amplify) offers broad virtual manipulatives such as number tiles, algebra tiles, polyominoes and balance scales [S36].
- Desmos: its accessibility page did not load during research, so its features are not cited here (UNVERIFIED).

### Patterns to adopt

1. Staged reveal with one idea per beat.
   Each Explain sequence has 4 to 6 labelled beats; each beat changes exactly one thing, following "Every movement ... deliberate" [S63].
2. Morph between representations instead of cutting.
   Odd numbers become L-shaped gnomons become a square; a trajectory becomes two energy bars.
   This is Manim's Transform idea of turning one object into its target [S62].
3. Camera choreography with a purpose.
   Move the camera only to reveal structure (for example, rotate from a side view of the ball's fall to a front view of the gnomon square), then hand control back to the viewer, as Manim's 3D camera moves and Ciechanowski's draggable views do [S61][S57].
4. Colour as meaning, fixed across the whole app.
   One colour per concept, reused in text labels, the scene and the Lean panel, always paired with a second cue such as shape, pattern or a text label to meet WCAG 1.4.1 [S43][S57].
5. Scrubbable time.
   A visible scrubber with chapter ticks; scrubbing backward is as valid as forward [S53][S57][S32].
6. Abstract over the parameter.
   After one concrete case, show many at once (a slider over `n`, a fan of trajectories, many random molecules) [S32].
7. Concrete first, claim last.
   State the general claim in words only after the viewer has seen the pattern, matching "definitions ... an ending point" [S63].
8. Implicit scaffolding in Play.
   Constrain controls so every reachable state is meaningful, and use instant feedback rather than instructions [S29].
9. Try to break it.
   An adversarial mode where the viewer builds the case most likely to fail (random, extreme or hand-built); a counter shows "cases tried: N, counterexamples found: 0".
   Every Break-it screen ends with the same honesty line: "You tried N cases. Lean checks all of them at once, including the ones nobody will ever try."
10. Show the reason, not just the result.
    Each sandbox has a "why" overlay that exposes the invariant (the gnomon, the box count, the edge-end count, the straight line of angles, the constant total bar).

## Per-problem designs

Shared page layout: 3D canvas (left or top), claim card with plain-words claim and Lean statement (right or bottom), mode tabs Explain / Play / Break it / Proof, and a scrubber under the canvas in Explain mode.
Shared accessibility: every interactive object has a DOM twin in a parallel accessibility tree (PhET's interactive-description approach [S30]); Tab moves between objects, arrow keys adjust the focused value, Enter activates; claim and result changes are announced in an `aria-live` region; `prefers-reduced-motion` replaces camera flights with cuts.
UNVERIFIED: these keyboard bindings are our proposal, not taken from a cited standard.
Shared palette (Okabe-Ito colour-universal-design set, hex values as commonly reproduced; the source page shows the palette as an image and does not list hex values, UNVERIFIED for exact hexes) [S44]: orange `#E69F00`, sky blue `#56B4E9`, bluish green `#009E73`, yellow `#F0E442`, blue `#0072B2`, vermilion `#D55E00`, reddish purple `#CC79A7`.

### 1. Galileo's falling ball (sum of first n odd numbers is n squared)

Engine: custom showcase built on Number Blocks.
Background: Galileo stated that distances in equal time intervals from rest go as the odd numbers from one [S46], so total distance grows as the square of time [S47].
Plain-words claim: "For every whole number n, adding the first n odd numbers (1 + 3 + 5 + ...) gives n times n."
Science framing shown beside it: "If a ball falls with constant acceleration and no air resistance, the distances in equal time steps go 1, 3, 5, 7, ... so after n steps it has fallen n squared units."

Explain sequence (about 60 s, scrubbable, 5 labelled beats):
1. "Drop": side view of a tall ruler; a ball falls with strobe flashes at equal time steps; ghost copies stay behind at each flash.
2. "Gaps": the gaps between ghosts light up in alternating colours and count themselves 1, 3, 5, 7.
3. "Lift": each gap lifts off the ruler and becomes a row of unit cubes (1, 3, 5, 7 cubes); camera swings from side view to front view.
4. "Bend": each row bends into an L-shaped gnomon (k cubes across, k-1 cubes up), and gnomons nest corner to corner into a 4 by 4 square.
5. "Claim": the square's side counter reads n = 4, then the camera pulls back while n animates through 5, 6, ..., 30, each new gnomon wrapping the previous square; the claim card fades in.

Play: slider over n (1 to 50); a toggle between "ball view" and "block view" morphs the same n between the two representations; the "why" overlay highlights that gnomon k adds exactly 2k - 1 cubes to a (k-1) by (k-1) square.
Break it: the viewer picks any n (or "surprise me", random up to 10,000 shown as an abstract counter rather than cubes) and drags gnomons into place; they can try to make a gnomon that leaves a gap or overlaps and the snap logic shows why it cannot (the arms are exactly k-1 long because the previous square is k-1 wide).
Insight moment: the square never has a hole and never sticks out.
Props: none beyond a sphere, a ruler and cubes; optional Kenney CC0 prop for a tower [S21].
Lean handoff line: "We checked n up to 50 by eye. Lean proves it for every n by induction: add one gnomon, keep a square."

### 2. DNA codons (pigeonhole: some meaning has at least 4 codons)

Engine: Sorter.
Fact base: the standard genetic code maps 64 codons to 20 amino acids plus stop; leucine, serine and arginine each have 6 codons and stop has 3 [S45].
Plain-words claim: "However you assign 64 codons to 21 meanings, at least one meaning gets 4 or more codons, because 21 boxes holding at most 3 each can hold only 63."
Note in the UI: the claim is about every possible assignment, not just the real genetic code.

Explain sequence (about 45 s):
1. "Words": three-letter codons spell out from A, C, G, U tiles; the camera pulls back to show all 64 in a 4 by 4 by 4 cube.
2. "Meanings": 21 bins appear, labelled with amino-acid letters plus a stop bin.
3. "Fill": codons fly into bins in the real assignment; the bins for L, S and R overflow to 6 [S45].
4. "Alien code": the codons scatter and refill with a random assignment; some bin still reaches 4.
5. "Why": every bin gets a lid at height 3; codons stack until 63 are placed, and the 64th has nowhere to go.

Play: sliders for number of items N and boxes k; the minimum guaranteed maximum, ceil(N / k), is drawn as a line on the bins.
Break it: the viewer drags codons into bins with a "max 3 per bin" goal and loses when the 64th codon cannot land; an "adversary AI" button tries a greedy spread and also fails.
Insight moment: the 64th codon hovering with no legal bin.
Accessibility: bins are a list in the DOM twin; arrow keys pick a bin, Enter drops the held codon; bin fullness is spoken as "3 of 3".

### 3. Molecules (number of odd-bond-count atoms is even)

Engine: Graph/Molecule.
Plain-words claim: "In any molecule, count the bonds at each atom (a double bond counts twice). The number of atoms with an odd count is always even, because every bond has two ends."
Modelling note: this treats a molecule as a multigraph where bond order is edge multiplicity; Lean's `SimpleGraph` versions would need a multigraph or weighted variant (see Open questions).

Explain sequence (about 60 s):
1. "Build": a methanol molecule assembles from instanced spheres and cylinders; the camera orbits once.
2. "Count": each atom shows a counter of its bond ends; odd counts glow with a ring marker (shape cue in addition to colour).
3. "Snip": every bond splits into two half-bonds that fly to a tally; the tally is always even (2 per bond).
4. "Pair up": odd atoms are joined by dotted arcs in pairs; none is left alone.
5. "Many": the scene tiles into a grid of 20 random molecules, every one with an even number of odd rings.

Play: an atom palette (H, C, N, O, Cl and a free "X" atom of any valence) and drag-to-bond; the odd-atom counter and the half-bond tally update live.
Break it: the goal is "make a molecule with exactly one odd atom"; whenever a bond is added the counter changes by 0 or 2, and an explanation pops up the first time it jumps by 2.
Insight moment: adding a bond to two even atoms makes two odd atoms at once.
Rendering: one instanced mesh for atoms and one for bonds [S16][S13]; drei `Text` for element symbols [S14].

### 4. Star parallax (triangle angles sum to 180 degrees)

Engine: Space-and-Motion (geometry mode).
Background: parallax uses Earth's orbit as a baseline and the parsec is the distance at which 1 AU subtends 1 arcsecond [S48].
Plain-words claim: "For every flat triangle, the three angles add up to a straight angle (180 degrees). That is why an astronomer who measures two angles of the Earth-Sun-star triangle knows the third."
Honesty note in the UI: the claim is about Euclidean (flat) triangles; real space is treated as flat for this measurement.

Explain sequence (about 70 s):
1. "Sky": camera in deep space with a `Stars` field [S15]; Earth orbits the Sun; a nearby star sits in front of the far field.
2. "Shift": the camera rides on Earth; the near star visibly shifts against the background over six months.
3. "Triangle": the Earth-Sun-star triangle draws itself, with three angle wedges in three palette colours and labels.
4. "Tear the corners": the three wedges detach and slide to one point, edge to edge, forming a straight line.
5. "Far star": the star moves to 100 and then 10,000 times farther; its angle shrinks to a sliver, the other two approach 90 degrees, and the wedges still form a straight line.

Play: drag any vertex in 3D (the triangle's plane follows); readouts of the three angles and their sum.
Break it: "make the angles add to more or less than 180": extreme drags, near-degenerate triangles and random triangles; the straight-line wedge view updates live and the sum readout stays at 180 (shown to 2 decimals to avoid floating-point noise).
Insight moment: the near-zero star angle; the tiny parallax angle is exactly what astronomers must measure.

### 5. Projectile (kinetic plus potential energy is constant)

Engine: Space-and-Motion (analytic kinematics mode).
Model: x(t) = x0 + v0 t - g t^2 / 2 componentwise (gravity on the vertical axis only); E(t) = (1/2) m |v(t)|^2 + m g h(t).
Derivation (our own, for the claim card): dE/dt = m v . a + m g v_h = m v_h (-g) + m g v_h = 0.
Plain-words claim: "For every launch speed, angle, mass and moment of the flight, motion energy plus height energy stays the same, as long as only gravity acts."

Explain sequence (about 60 s):
1. "Launch": a cannon fires a ball; a trail draws the parabola; camera tracks alongside.
2. "Two bars": next to the ball, an orange motion-energy bar and a blue height-energy bar (with distinct hatching) grow and shrink.
3. "Stack": the bars stack into one column whose top is a fixed dashed line.
4. "Scrub": the timeline is scrubbed back and forth; the column top never moves.
5. "Fan": ten trajectories with different angles fan out at once (abstracting over angle [S32]); every column top sits on its own fixed line.

Play: sliders for speed, angle, mass and gravity; scrub any moment; the energy column follows the ball.
Break it: try to find a moment or launch where the total changes; then an "add air drag" switch makes the total sink, showing which assumption the claim depends on.
Prior art: PhET's Energy Skate Park: Basics, the simulation used in the implicit scaffolding paper [S29].
Note: no physics engine; positions come from the closed form, so scrubbing is exact.

## Level-config schemas

Goal: an LLM fills one JSON object per problem; the engine renders it; humans review it, as Brilliant does for its generated problems [S37].
Prior art for LLMs emitting structured scene specs: LayoutGPT generates layouts in a style-sheet-like format, including 3D indoor scenes (NeurIPS 2023) [S40]; Holodeck has GPT-4 produce object choices and spatial relations that a solver then lays out (CVPR 2024) [S39].
Brilliant reports making its engine representations more LLM-friendly but does not publish the format [S37].

Design rules derived from Claude structured outputs limits [S41]:
- Every object sets `additionalProperties: false`.
- Use `anyOf` with a `const` discriminator (`engine`), not `oneOf`.
- No recursion; keep nesting shallow.
- Numeric ranges and string lengths are not enforced by the API, so Zod validates them after generation, and failed configs go back to the LLM with the error.
- Write schemas once in Zod and export with `z.toJSONSchema()` (Draft 2020-12 by default) [S42].

Common header (all engines):

```json
{
  "id": "odd-sum-squares",
  "engine": "numberBlocks",
  "title": "Galileo's falling ball",
  "claimPlain": "For every whole number n, adding the first n odd numbers gives n times n.",
  "scienceHook": "Distances in equal time steps go 1, 3, 5, 7.",
  "leanTheorem": "Problems.OddSum.sum_odd_eq_sq",
  "honestyLine": "You checked some n. Lean checks every n.",
  "palette": { "primary": "orange", "secondary": "skyBlue", "highlight": "vermilion" },
  "explain": { "beats": [ { "label": "drop", "caption": "Watch the gaps.", "durationSec": 10 } ] },
  "play": { },
  "breakIt": { }
}
```

`palette` values are names from a fixed enum, never free hex values, so the LLM cannot break colour-blind safety.
`beats[].label` must be one of the beat ids the engine implements; captions are free text.

Engine-specific `play` and `breakIt` blocks:

```json
{ "engine": "numberBlocks",
  "play": { "shape": "gnomonSquare", "nMin": 1, "nMax": 50, "nStart": 4, "altView": "fallingBall" },
  "breakIt": { "mode": "pickN", "randomMax": 10000, "showInvariant": "gnomonArmsMatch" } }

{ "engine": "sorter",
  "play": { "items": 64, "boxes": 21, "itemLabels": "codons", "boxLabels": "aminoAcidsPlusStop", "realAssignment": "ncbiTable1" },
  "breakIt": { "mode": "capEachBox", "cap": 3, "adversary": "greedySpread" } }

{ "engine": "graph",
  "play": { "palette": ["H", "C", "N", "O", "Cl", "X"], "allowBondOrders": [1, 2, 3], "start": "methanol" },
  "breakIt": { "goal": "exactlyOneOdd", "randomMolecules": 20, "showInvariant": "halfBondTally" } }

{ "engine": "spaceMotion",
  "mode": "triangle",
  "play": { "vertices": ["earth", "sun", "star"], "draggable": ["star", "earth"], "decimals": 2 },
  "breakIt": { "goal": "angleSumNot180", "extremes": ["farStar", "nearlyFlat"] } }

{ "engine": "spaceMotion",
  "mode": "projectile",
  "play": { "speed": [5, 40], "angleDeg": [5, 85], "mass": [0.5, 10], "gravity": [1.6, 24.8] },
  "breakIt": { "goal": "totalEnergyChanges", "assumptionToggle": "airDrag" } }
```

Validation beyond the schema: every slider range must contain its start value; `items > cap * boxes` must hold for the sorter claim to be non-trivial; the claim text must not use the words "proof" or "proved" for anything except the Lean panel.

## Performance notes

- Use on-demand rendering: `frameloop="demand"`, calling `invalidate()` when state changes; during Explain playback the timeline invalidates every frame, and in idle Play mode the GPU rests [S13].
- Instance repeated objects (cubes, codons, atoms, bonds, stars) and reuse geometries and materials; keep distinct meshes to a few hundred [S13][S16].
- Use drei `PerformanceMonitor` to lower quality when FPS drops, `regress()` during camera moves, and scale DPR with the performance factor [S13].
- Cap DPR at about 1.5 to 2 for high-density screens; Ciechanowski caps his canvas scale at 2 in the Gears article source (`Math.min(2, window.devicePixelRatio || 1)`) [S57].
- Renderer: stay on `WebGLRenderer`.
  three.js's manual says `WebGPURenderer` falls back to a WebGL 2 backend automatically, imports from `three/webgpu`, does not support `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` or `EffectComposer`, and is "still in an experimental state"; it also says `WebGLRenderer` remains maintained and recommended for pure WebGL 2 apps [S17].
- WebGPU availability (caniuse data): Chrome and Edge from 113 (Linux depends on hardware and drivers), Chrome for Android from 158, iOS Safari from 26.0; desktop Safari only on macOS 26 Tahoe or later; Firefox by default only on Windows and on macOS 26 with Apple Silicon [S18].
  MDN marks WebGPU "Limited availability", not Baseline, and secure-context only [S19].
- Touch: build controls on pointer events and give every draggable a large invisible hit area; UNVERIFIED that R3F's pointer events unify mouse and touch on all targets, since the R3F events page was not fetched.
- Text: preload the font and character set for drei `Text` to avoid flashes [S14].
- Keep the physics-free design: it removes a 1.65 MB gzip WASM download [S20] and makes every frame reproducible.

## Open questions

1. GSAP licence: confirm the team is comfortable with a non-OSI licence owned by Webflow in a public repo [S8]; the fallback is a small in-house timeline with labels and easing.
2. Theatre.js 1.0: the README promises a return to the public repo with OSS terms [S55]; recheck before any post-hackathon motion-design work.
3. Lean statements for the molecule problem: bond orders make molecules multigraphs, so decide whether to model them as a multigraph, a weighted graph, or a `SimpleGraph` with single bonds only, and say so in the claim card.
4. Lean lemma names (for example Mathlib handshake and triangle-angle lemmas) were not checked in this research (UNVERIFIED); the Lean research track should confirm them.
5. Parallax claim scope: confirm wording that the 180-degree claim is about flat geometry and that real parallax measurements use this as an approximation.
6. Galileo framing: present the physics as an idealisation (constant acceleration, no air) so the math claim, not the physics, is what Lean proves.
7. Whether to adopt manim-web later for a Manim-style 2D overlay layer; it is MIT and active but young [S35].
8. Desmos accessibility features were not verified (page did not render) [S49].
9. Exact Okabe-Ito hex values should be confirmed against the original publication before final palette lock [S44].

## Sources

- S1: npm registry, three latest. https://registry.npmjs.org/three/latest
- S2: npm registry, @react-three/fiber latest. https://registry.npmjs.org/@react-three/fiber/latest
- S3: npm registry, @react-three/drei latest. https://registry.npmjs.org/@react-three/drei/latest
- S4: npm registry, @react-three/rapier, and repo licence. https://registry.npmjs.org/@react-three/rapier and https://github.com/pmndrs/react-three-rapier/blob/main/LICENSE
- S5: npm registry, @dimforge/rapier3d-compat, and README. https://registry.npmjs.org/@dimforge/rapier3d-compat/latest and https://github.com/dimforge/rapier.js
- S6: npm registry, cannon-es. https://registry.npmjs.org/cannon-es
- S7: npm registry, gsap latest. https://registry.npmjs.org/gsap/latest
- S8: GSAP Standard "no charge" licence. https://gsap.com/standard-license
- S9: npm registry, leva. https://registry.npmjs.org/leva
- S10: npm registry, zustand. https://registry.npmjs.org/zustand
- S11: npm registry, troika-three-text. https://registry.npmjs.org/troika-three-text
- S12: React Three Fiber introduction. https://r3f.docs.pmnd.rs/getting-started/introduction
- S13: React Three Fiber, Scaling performance. https://r3f.docs.pmnd.rs/advanced/scaling-performance
- S14: drei Text. https://drei.docs.pmnd.rs/abstractions/text
- S15: drei Stars (sidebar links Sky). https://drei.docs.pmnd.rs/staging/stars
- S16: drei Instances. https://drei.docs.pmnd.rs/performances/instances
- S17: three.js manual, WebGPURenderer (source file in repo). https://threejs.org/manual/#en/webgpurenderer and https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpurenderer.html
- S18: caniuse WebGPU data. https://caniuse.com/webgpu and https://github.com/Fyrd/caniuse/blob/main/features-json/webgpu.json
- S19: MDN WebGPU API. https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API
- S20: jsDelivr files measured on 2026-11-30. https://cdn.jsdelivr.net/npm/three@0.187.0/build/ , https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js , https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs , https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js , https://cdn.jsdelivr.net/npm/troika-three-text@0.54.0/dist/troika-three-text.esm.js , https://cdn.jsdelivr.net/npm/zustand@5.1.0/esm/vanilla.mjs
- S21: Kenney support and licence FAQ. https://kenney.nl/support
- S22: Kenney Animated Characters Protagonists. https://kenney.nl/assets/animated-characters-1
- S23: Kenney Mini Characters. https://kenney.nl/assets/mini-characters
- S24: Quaternius FAQ. https://quaternius.com/faq.html
- S25: Quaternius Universal Animation Library (via search results). https://quaternius.com/packs/universalanimationlibrary.html and https://quaternius.itch.io/universal-animation-library
- S26: Quaternius home (pack list). https://quaternius.com/
- S27: Poly Pizza example model page. https://poly.pizza/m/1-ClUMXHL57
- S28: Poly Pizza search page with Licence filter. https://poly.pizza/search/atom
- S29: Podolefsky, Moore, Perkins, "Implicit scaffolding in interactive simulations". https://arxiv.org/abs/1306.6544
- S30: PhET accessibility research and design. https://phet.colorado.edu/id/accessibility/research
- S31: Bret Victor, Explorable Explanations. https://worrydream.com/ExplorableExplanations/
- S32: Bret Victor, Up and Down the Ladder of Abstraction. https://worrydream.com/LadderOfAbstraction/
- S33: Nicky Case, explorable explanations workshop notes. https://blog.ncase.me/explorable-explanations/
- S34: 3b1b/manim repository (MIT). https://github.com/3b1b/manim
- S35: manim-web repository and npm. https://github.com/maloyan/manim-web and https://registry.npmjs.org/manim-web
- S36: Polypad. https://polypad.amplify.com/p
- S37: Brilliant blog, "Hand-crafted, machine-made". https://blog.brilliant.org/hand-crafted-machine-made/
- S39: Holodeck (CVPR 2024). https://arxiv.org/abs/2312.09067
- S40: LayoutGPT (NeurIPS 2023). https://arxiv.org/abs/2305.15393
- S41: Claude structured outputs docs. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- S42: Zod JSON Schema docs. https://zod.dev/json-schema
- S43: W3C, Understanding SC 1.4.1 Use of Color. https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- S44: Okabe and Ito, Color Universal Design. https://jfly.uni-koeln.de/color/
- S45: NCBI, The Genetic Codes (Standard Code). https://www.ncbi.nlm.nih.gov/Taxonomy/Utils/wprintgc.cgi?chapter=tgencodes
- S46: Galileo, Two New Sciences (Crew and de Salvio translation, UVA course site). https://galileoandeinstein.phys.virginia.edu/tns_draft/tns_153to160.html
- S47: J. D. Norton, paper on Galileo's law of fall. https://sites.pitt.edu/~jdnorton/papers/Galileo_fall_induction.pdf
- S48: UNL Astronomy Education, Parallax. https://astro.unl.edu/naap/distance/parallax.html
- S49: Desmos accessibility (did not render). https://www.desmos.com/accessibility
- S50: npm registry, @react-three/a11y. https://registry.npmjs.org/@react-three/a11y
- S52: npm registry, @motion-canvas/core. https://registry.npmjs.org/@motion-canvas/core
- S53: GSAP Timeline docs. https://gsap.com/docs/v3/GSAP/Timeline/
- S54: npm registry, @theatre/core, @theatre/studio, @theatre/r3f; Theatre.js site. https://registry.npmjs.org/@theatre/core , https://registry.npmjs.org/@theatre/studio , https://www.theatrejs.com/
- S55: Theatre.js repository README (licence section and 1.0 note). https://github.com/theatre-js/theatre
- S56: npm registry, camera-controls. https://registry.npmjs.org/camera-controls
- S57: Bartosz Ciechanowski articles and scripts. https://ciechanow.ski/moon/ , https://ciechanow.ski/js/moon.js , https://ciechanow.ski/gears/ , https://ciechanow.ski/js/gears.js
- S58: npm registry, zod. https://registry.npmjs.org/zod
- S59: Motion Canvas repository README. https://github.com/motion-canvas/motion-canvas
- S60: MathBox repository and npm. https://github.com/unconed/mathbox and https://registry.npmjs.org/mathbox
- S61: Manim Community, ThreeDScene. https://docs.manim.community/en/stable/reference/manim.scene.three_d_scene.ThreeDScene.html
- S62: Manim Community, Transform. https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html
- S63: 3Blue1Brown FAQ. https://www.3blue1brown.com/faq
- S64: Reducible repository README. https://github.com/nipunramk/Reducible
- S65: Primer-Learning PrimerTools repository (README and PrimerConfig.cs). https://github.com/Primer-Learning/PrimerTools
