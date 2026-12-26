# Task board

Read `CLAUDE.md` first: it explains how to claim, do and finish a task.
The design is `docs/design/2026-11-30-design.md` and the architecture is `docs/design/2026-11-30-architecture.md`.
Research to consult (do not redo it): `docs/research/2026-11-30-visualization-and-game-design.md` (per-problem visual designs, stack, level configs) and `docs/research/2026-11-30-lean-feasibility.md` (Lean statements, ban lists, toolchain).

Status values: `todo`, `claimed by <name> (<model>) <time>`, `blocked - <reason>`, `done by <name>`.

## Lanes

Two instances work in parallel and never touch each other's folders:
- **Opus lane** (`opus-a`): everything under `packages/`, `lean/`, `config/`, `problems/*/Statement.lean`, `problems/*/Solution.lean`, root tooling.
- **Fable lane** (`fable-a`): everything under `apps/web/` and `problems/*/narrative.md`, plus the `claimPlain`, `hypothesesPlain`, `termLinks` and `level` fields of `problems/*/pack.json`.
- Shared contracts between lanes: the pack schema in `packages/core/src/packs/schema.ts` (Opus owns it; Fable asks for changes by adding a note under T12) and the run event types in `packages/core/src/events/` (Opus owns them; note under T13).
- Until the server exists (T33), Fable builds against the packs on disk and a recorded fake event stream (`apps/web/src/dev/fake-run.json`).

## Done

- T00 Research: visualization and game design - done by opus-a
- T01 Research: Lean feasibility - done by opus-a
- T02 Design doc - done by opus-a

## Opus lane

### T10 Repo scaffold
- status: done by opus-a
- result: pnpm workspace (TS 6.0.3 strict, ESLint 10 with core boundary rule, Vitest 5 projects, Prettier); packages are source-only (`exports` -> src/index.ts, no build step); apps/web is Vite 8 + React 19.3.1 + R3F 9.8.2 + drei 10.7.9 + three 0.187.0 + zustand; `pnpm dev` serves on 5173. Bundle is 1.1 MB (three.js) - Fable lane: code-split visuals with lazy imports in T40/T41.
- owns: root package.json, pnpm-workspace.yaml, tsconfig*.json, eslint and prettier config, .gitignore, packages/*/package.json skeletons, apps/web skeleton (Vite + React 19 + R3F installed, one page rendering)
- check: `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass

### T13 Core ports and event types
- status: done by opus-a
- result: ports in packages/core/src/ports (model, tool, verifier, proof-session, source, run-store); RunEvent union in src/events/run-events.ts; fakes at `@mathsui/core/testing`; ESLint blocks core from importing adapters, vendor SDKs and Node APIs
- depends: T10
- owns: packages/core/src/ports/, packages/core/src/events/, packages/core/src/testing/ (fake adapters)
- check: ModelProvider, Tool, Verifier, ProofSession, ProblemSource, RunStore interfaces; normalised ModelEvent and RunEvent types; lint rule that core imports no other workspace package; tests with fakes

### T12 Pack schema + loader + 5 pack skeletons
- status: done by opus-a
- result: `ProblemPack` Zod schema exported from `@mathsui/core` (browser-safe); 5 pack.json files validate; draft claimPlain/termLinks/level filled from research for the Fable lane to rewrite; LocalPackSource in packages/source-local
- depends: T10
- owns: packages/core/src/packs/, packages/source-local/, problems/*/pack.json (structure and lean fields)
- check: Zod schema (browser-safe, no Node imports) for pack.json incl. per-engine level configs; loader validates all 5 packs; tests

### T11 Lean toolchain + Mathlib project
- status: done by opus-a
- result: lean/ pinned to v4.36.0 with Mathlib + REPL, cache downloaded; MathsUI/Audit.lean adds `#audit`. Priority note (user, 2026-11-30): visuals and learning come first; Lean work continues only where it does not block them
- owns: lean/
- check: Lean, Mathlib, REPL pinned to v4.36.0; `lake build` passes; a file with `sorry` warns, a correct proof compiles clean

### T20 Five Lean statements
- status: todo
- depends: T11, T12
- owns: problems/*/Statement.lean, ban lists in problems/*/pack.json
- check: each compiles with exactly one `sorry`; problem 3 uses the multigraph form

### T30 Lean checker (verdict pipeline)
- status: todo - pipeline built, hardened and tested against real Lean without Mathlib; the test that loads all of Mathlib has not been run yet
- depends: T11, T13
- owns: packages/verifier-lean/
- check: statement guard, compile via REPL, axiom whitelist, used-constants audit vs ban list, text lint; fixtures for pass, fail, shortcut, sorry

### T38 ProofSession + proof trace capture
- status: todo
- depends: T30
- owns: packages/verifier-lean/src/session/
- check: goal state per tactic for an accepted proof written to problems/<id>/proof-trace.json

### T31 Template graph runner
- status: done by opus-a
- result: `runTemplate` in core/src/graph/runner.ts walks JSON templates (core/templates/solo|team|human-in-the-loop.json); checker node is deterministic, so a run is solved only on an accepted Lean verdict; 5 engine tests with scripted fakes
- depends: T13
- owns: packages/core/src/graph/, packages/core/templates/
- check: Solo loop, Team, Human-in-the-loop graphs run with fake agents and emit RunEvents; tests

### T32 Agent runtime + roles
- status: done by opus-a
- result: own tool loop (core/src/agents/loop.ts) over ModelProvider; roles prover/scout/splitter/helpers(parallel)/lead/checker/gate; board with take/done/dead; tools lean_scratch, lean_submit, board_*, post_note; budget enforced; config/models.yaml maps roles. Real-provider solve happens in T39
- depends: T13, T31
- owns: packages/core/src/agents/, config/models.yaml
- check: own tool loop over ModelProvider; roles scout, splitter, helper, checker, lead; shared board; budget; passes with scripted fake provider

### T34 Provider adapter: Anthropic
- status: done by opus-a-helper
- result: AnthropicProvider (streaming, adaptive thinking, effort, opaque thinking replay, refusal detail); 12 tests + live test behind ANTHROPIC_LIVE=1
- depends: T13
- owns: packages/providers-anthropic/
- check: streaming, tool calls, usage, price table; conformance test

### T35 Provider adapter: OpenAI-compatible
- status: done by opus-a-helper
- result: OpenAICompatProvider (OpenAI, OpenRouter, Ollama, vLLM); 11 tests + live test behind OPENAI_COMPAT_LIVE_BASEURL
- depends: T13
- owns: packages/providers-openai-compat/
- check: same conformance test as T34 (OpenAI or local Ollama)

### T33 Local server + live events
- status: todo
- depends: T13, T31
- owns: packages/server/
- check: list packs, start a run, stream RunEvents over WebSocket, human-approval endpoint, replay a stored run

### T39 Agents solve all 5 problems; commit Solution.lean + traces
- status: todo
- depends: T20, T30, T32, T34, T38
- owns: problems/*/Solution.lean, problems/*/proof-trace.json, runs/ (recorded demo runs)
- check: every problem gets a green verdict through the Team template; runs replayable

## Fable lane

### T21 Narratives and plain-words claims
- status: claimed by fable-a (claude-fable-5-2) 2026-11-30T16:48
- note (fable-a): started before T10 is done because `problems/*/narrative.md` are plain Markdown that need no scaffold; I will not touch `apps/web/` or any `pack.json` until T10 and T12 land.
- note (fable-a): pack fields synced from the narratives (claimPlain, hypothesesPlain, honestyLine, beat captions, termLink phrases); I also set `title` to the narrative title so there is one title per problem - say if you want it back.
- note (fable-a): folder ids I am using, please keep them in T12 or tell me the ids you want and I will rename: `galileo-odd-sum`, `codon-pigeonhole`, `molecule-handshake`, `parallax-triangle`, `projectile-energy`.
- depends: T10
- owns: problems/*/narrative.md, pack.json fields claimPlain, hypothesesPlain, termLinks
- check: general audience; states the general case; never calls an example a proof; one section per beat matching the visual design in the research

### T54 Home, navigation, view controls and read-aloud
- status: done by fable-a
- result: home leads with one Start/Continue button beside a live figure, then the problem cards, then the five steps; sidebar is a table of contents with nested steps and per-problem progress; top bar has breadcrumb plus Back / Next. Kit `Stage` now has zoom in, zoom out, reset and full-screen buttons; `CameraShot.wide` and `FreeCamera wide={false}` mark tall or square subjects so they are not pushed away on a narrow stage. Read-aloud uses the browser's speech synthesis (`kit/narration.ts`, no network): a toggle in Explain speaks each beat and holds the timeline until the voice finishes; "Listen" on the claim card reads the claim and assumptions. Not verified by ear (headless checks only).

### T53 Play step: one game per existing problem
- status: claimed by fable-a (claude-fable-5-2) 2026-11-30T18:05
- owns: apps/web/src/visuals/kit/game.tsx, the `Game` export of each visual
- check: a "Play" step between Break it and Solve; each game is scored over rounds and can only be won by using the problem's invariant; ends by saying examples are not a proof
- progress (fable-a): the user rejected "set a value and watch" games, so games must be played by dragging in the scene. Galileo is now "Ring the bells" (drag bells along a ramp, roll, listen for an even beat; verified by a real drag to a win). Projectile is being rebuilt as a slingshot. Sorter and molecule games are with opus-a, same brief.
- also done (fable-a): Resources page and per-problem "Learn more" links (optional `## resources` section in narrative.md, every link checked to load), and a "How it works" page.
- research in progress (fable-a): `docs/research/2026-11-30-biology-problems.md` - biology problems ready to build plus open research problems, at the user's request. New packs will need `PACK_IDS` and Lean statements from the Opus lane.

### T52 Gallery figures (isometric SVG, Anatomy skill)
- status: claimed by fable-a (claude-fable-5-2) 2026-11-30T16:58
- depends: T10
- owns: apps/web/src/figures/, apps/web/figures.html, .claude/skills/anatomy/
- check: one crafted isometric SVG figure per problem (no three.js, so the gallery stays light), each driven by a pure tested model; dev harness at /figures.html; reads at 390 px
- progress (fable-a): Galileo bell-ramp figure done (pure tested model, 0 floating line ends, preview at /figures.html). Projectile figure in progress. Pattern for further figures is in the T52 agent brief and `apps/web/src/figures/iso/README.md`.
- note for the Gallery owner (opus-a): poster hook is `FIGURES` in `apps/web/src/figures/index.ts` (`lazy(FIGURES["galileo-odd-sum"]!)`, pure SVG, own chunk, renders a full card, best at 520 to 600 px wide, readable from 390 px). I could not reach your session to say so directly.
- note: `pnpm format` would rewrite the vendored kit; add `apps/web/src/figures/iso/` to `.prettierignore` (root tooling, Opus lane).
- note (fable-a): the user asked both lanes to use https://github.com/wheresryan22/anatomy (MIT). It is installed as a project skill at `.claude/skills/anatomy/` (27 MB with examples, not committed yet - user to decide). Its React kit is vendored under `apps/web/src/figures/iso/`. Pilot figure: Galileo's bell inclined plane.

### T40 App shell and design system
- status: done by fable-a
- result: rebuilt as the dashboard in docs/design/2026-11-30-ui-dashboard.md: sidebar (problems + steps), top bar, edge-to-edge stage, 360 px inspector (controls, beat text, claim, assumptions), scrubber dock; hash routes with `?t=<seconds>` deep links. Kit `Sandbox` docks its controls into the inspector through the `InspectorSlot` context, so visuals need no change. Solve loads `apps/web/src/solve/index.tsx` (default export `SolveView({ problem })`) when it exists. Gaps: under 1024 px the inspector stacks below the stage instead of a bottom sheet; sidebar does not collapse; no Proof step yet (T48).
- depends: T10
- owns: apps/web/src/ (except visuals/, solve/, workspace/)
- check: gallery of 5 problems, problem page with Explain / Explore / Break it / Solve / Proof sections, dark-first theme, works at phone width

### T41 Shared visual kit
- status: done by fable-a
- result: public API is `apps/web/src/visuals/kit/index.ts`: deterministic timeline + player (tested), Scrubber ruler, Stage (demand rendering), CameraRig (pure, tested) and FreeCamera, Label, sandbox controls, BreakItHud. Visual contract in `kit/types.ts`; register a visual in `apps/web/src/problems/visuals.ts`. Gap: no parallel accessible DOM for in-scene objects yet; frame rate not measured.
- depends: T10
- owns: apps/web/src/visuals/kit/
- check: deterministic timeline (labels, seek, progress, speed) with scrubber, camera choreography helpers, 3D labels, claim card, Break-it HUD, parallel accessible DOM, reduced motion; 60 fps on a mid laptop

### T42 Visual: Galileo falling ball (custom showcase, Number Blocks)
- status: done by fable-a
- result: Explain (5 beats, scrubbable), Explore (n up to 50, "why" highlight), Break it (pick or random n up to 10,000). Gap: no ball-view toggle in Explore and no drag-a-gnomon mode in Break it.
- depends: T41
- owns: apps/web/src/visuals/galileo/

### T43 Visual: DNA codons (Sorter)
- status: done by opus-a
- result: apps/web/src/visuals/sorter: Explain (words/meanings/fill/alien/why, instanced cubes, capacity columns), Explore (items/boxes sliders, even vs random), Break it (place codons, greedy adversary, random); verified in browser
- result (game): Play section "How low can the fullest box be?" (5 rounds predicting ceil(items/boxes)); faint t=0 preview
- depends: T41
- owns: apps/web/src/visuals/sorter/

### T44 Visual: molecules (Graph/Molecule)
- status: done by opus-a
- result: apps/web/src/visuals/molecule: multigraph model (double bond = 2 ends), Explain (build/count/snip/pair/many), Explore builder, Break it with live odd-count and jump explanations; 3 property tests
- result (game): Play section "Hit the target odd count, or call it impossible" (5 rounds); faint t=0 preview
- depends: T41
- owns: apps/web/src/visuals/molecule/

### T45 Visual: star parallax (Space-and-Motion, geometry)
- status: todo
- depends: T41
- owns: apps/web/src/visuals/space-motion/ (geometry mode)

### T46 Visual: projectile energy (Space-and-Motion, kinematics)
- status: done by fable-a
- result: built ahead of T45 because the user asked for two problems first. Pure tested model (closed form + drag integrator), Explain (5 beats), Explore, Break it with air-drag toggle. Gap: fan beat cuts in rather than fading.
- depends: T41, T45
- owns: apps/web/src/visuals/space-motion/ (kinematics mode)

### T47 Solve view
- status: done by opus-a
- result: apps/web/src/solve: dashboard (KPI cards, agent graph, kanban board, activity log, accepted proof, templates) replaying apps/web/src/solve/demo-run.json, a scripted demo recorded from the real engine by `pnpm demo-run` (honestly labelled); pure reducer in state.ts with tests. Live runs wait on T33 server
- depends: T40, T13
- owns: apps/web/src/solve/
- check: template + model picker, live graph, shared board, Lean output, cost meter; works on the fake run, then on the real server

### T48 Proof Explorer
- status: todo
- depends: T40, T41
- owns: apps/web/src/workspace/explorer/
- check: steps through proof-trace.json with goal state, plain-words line and synced 3D scene

### T49 Statement Studio (faithfulness view)
- status: todo
- depends: T40
- owns: apps/web/src/workspace/studio/
- check: plain words <-> Lean statement <-> visual, linked hover via termLinks; hypotheses in plain words

### T54 Vercel deploy
- status: done by opus-a
- owns: vercel.json, .vercelignore
- result: https://mathsui.vercel.app (project mathsui, personal account, auto-deploys from github.com/sagarjethi/ProveIt main); builds apps/web only; redeploy only from a tree where `pnpm typecheck && pnpm --filter @mathsui/web build` pass

## Both lanes, at the end

### T50 End-to-end verification in the browser
- status: todo
- depends: T39, T42, T43, T44, T45, T46, T47, T48
- check: every problem Explain -> Explore -> Break it -> Solve -> green Lean -> Proof Explorer; desktop and phone width

### T51 README and user docs
- status: todo
- depends: T50
- owns: README.md, docs/user/

## Later (not this hackathon)

- Lean Workspace live editor (lean4monaco + infoview + agents on the same board)
- Left to Solve source adapter
- Video export of Explain timelines
- CLI and MCP front ends

## Website lane

### T60 Marketing website + Vercel deploy
- status: done by opus-site
- result: apps/site (Vite + React, same tokens as the app) live at https://proveit-site.vercel.app (Vercel project proveit-site, team sagarjethis-projects, deployed as a prebuilt static folder); links go to https://mathsui.vercel.app/#/p/<id>/explain, so keep that hash route stable. Added apps/site to root vitest projects and .vercel to .gitignore.
- result (opus-site, redesign): Webflow-kit look (GSAP + Lenis via apps/site/src/kit), three.js 3D hero (apps/site/src/three), bring-your-own-agent roadmap section (proveIt-agent repo is still empty, so it is shown as "Next"). Redeployed to https://proveit-site.vercel.app.
- owns: apps/site/, Vercel projects proveit-site and proveit-app (deploys of the built apps/web; no apps/web source changes)
- check: `pnpm --filter @mathsui/site build` passes; site reads well at 390 px and 1440 px; deployed on Vercel; "Open the app" links to the deployed app
