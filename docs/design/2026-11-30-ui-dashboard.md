# UI direction: an app-style dashboard, not a scrolling document

Status: requested by the user on 2026-11-30 ("does not look good UI-wise; dashboard style, admin style").
Mobbin is not connected yet (needs `/mcp` sign-in); once it is, pull references for "dashboard", "learning app lesson view" and "devtools inspector" and refine this.
Until then the references are Linear (sidebar + dense lists), Vercel (dark cards, status chips), Figma/Blender (stage + inspector), Brilliant (lesson stepper).

## Problems with the current page

- It reads like a long article: hook paragraph, tabs, stage, then the claim far below.
- The 3D stage is not the hero: it is cramped between text blocks and does not fill the viewport.
- Controls and readouts sit under the canvas, so the viewer scrolls away from the scene to use them.
- The Break-it scoreboard is a big box above the stage instead of a compact overlay.
- No sense of an app: no persistent navigation, no status, no place for the agent run.

## Layout (desktop, 1280+)

```
+------------+---------------------------------------------------------------+
| SIDEBAR    | TOP BAR: problem title . science tag . difficulty   [Lean: idle] [$0.00 / $3] |
| logo       +-------------------------------------------+-------------------+
| Problems   |                                           | INSPECTOR         |
|  > Galileo |                                           | Claim (term-linked)|
|    Codons  |            3D STAGE (fills space)         | Assumptions        |
|    Molecule|                                           | Controls (sliders) |
|    Parallax|   overlay: beat caption bottom-left       | Readouts (cards)   |
|    Thrown  |   overlay: Break-it counter top-right     | Hint / why         |
| ---------- |                                           |                   |
| Sections   +-------------------------------------------+                   |
|  Explain   | DOCK: play . scrubber with beat ticks . speed . beat chips      |
|  Explore   +---------------------------------------------------------------+
|  Break it  |
|  Solve     |
|  Proof     |
| ---------- |
| Workspace  |
|  Studio    |
|  Runs      |
+------------+
```

- Sidebar 240 px, collapsible to 64 px icons; problems show a status dot (not started / explored / solved by Lean).
- Top bar 56 px: breadcrumb, chips for science field and difficulty, run status and budget on the right.
- Stage takes all remaining space (min 480 px tall), edge to edge, no border, page ground colour.
- Inspector 360 px on the right, scrolls independently; sections as compact cards with 12 px radius.
- Dock 64 px under the stage only in Explain: play/pause, scrubber with chapter ticks, speed, beat chips.
- Narrative text moves into the inspector as the current beat's caption + "Read more" expander; the hook becomes a one-line subtitle in the top bar.

## Solve view (dashboard)

- Left: agent graph (nodes light up: scout -> splitter -> helpers -> lead -> check).
- Centre: board as a kanban (Open / Taken / Done / Dead) with Lean code previews.
- Right: Lean output log (monospace, colour by severity) and verdict card.
- Top: KPI cards: elapsed time, tokens, cost vs budget, verdict.

## Tablet and phone

- Under 1024 px: sidebar becomes a top drawer; inspector becomes a bottom sheet (peek height 120 px) over the stage.
- Under 640 px: stage 60vh, dock fixed at the bottom, inspector sheet draggable.

## Visual system

- Dark-first ground `#12172A`, surface `#1A2036`, raised `#222A44`, line `#2C3654`, text `#EDE8DB`, muted `#9AA3BF`.
- One display face for titles, one UI sans for controls at 13-14 px, tabular numbers in readouts.
- 8 px spacing grid; 12 px card radius; 1 px hairlines instead of heavy borders.
- Status chips: solved = bluish green, running = sky blue, failed = vermilion (always with an icon, not colour alone).
- Motion: 150-200 ms ease-out on panels; never animate the stage container.

## Contract for visuals (unchanged API, new placement)

- `Explain` stays three.js-only; the shell puts it in the stage and the dock.
- `Explore` and `BreakIt` currently render a `Sandbox` (stage + panel). The kit's `Sandbox` should render its `stage` into the main stage area and its `children` into the inspector, so visuals need no change.
- `BreakItHud` passed as `Stage` overlay should render as a compact chip cluster in the stage's top-right corner.

## Problem list page (dashboard home)

User request, 2026-11-30: the list page and the detail page must be properly visual.

- Top stats strip: number of problems, solved by Lean (x of 5), fields covered.
- Filter chips: field (physics, biology, chemistry, astronomy) and difficulty.
- "Continue where you left off" hero card for the last problem opened (stored per viewer in localStorage).
- Responsive grid of rich cards, each with:
  - a 16:10 poster of the problem's visual at a key beat (static frame or a cheap CSS/SVG poster, so the gallery loads no three.js);
  - title, one-line science hook, field chip and difficulty dots;
  - a status chip (Not started, Explored, Solved by Lean) with an icon, not colour alone;
  - progress through Explain, Explore, Break it and Solve as four small segments.
- Hover lifts the card slightly; reduced motion disables it.

## Problem detail page

- Header band: title, hook, chips and a primary "Watch the explanation" button.
- Section tabs become a stepper with completion ticks.
- The claim card stays visible in the inspector, with term links coloured to match the scene.
- Every section ends with a next-step button, for example "Now try to break it".
