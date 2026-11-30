# mathsUI - project rules for every agent

This repo is worked on by several Claude Code instances at the same time (for example one on Opus 5.5 and one on Fable 5.2).
Read this file and `docs/TASKS.md` before doing anything.

## What we are building

A local web app where anyone (a general audience, not only kids) understands, explores, and then watches AI agents formally prove problems that combine math and science.
Flow for every problem: Explain (cinematic, scrubbable 3D explanation in the spirit of 3Blue1Brown and Bartosz Ciechanowski) -> Explore (interactive sandbox with a "try to break it" mode) -> Solve (agent team proves it in Lean 4, checked by the Lean compiler).
Starter set: 5 problems (Galileo odd-number law, DNA codon pigeonhole, molecule handshake lemma, star parallax triangle, projectile energy conservation).

Architecture is modular and model-agnostic: read `docs/design/2026-11-30-architecture.md` before writing code.
The core owns interfaces (ports); every model vendor, checker, problem source and front end is an adapter package.
Never import a vendor SDK (Anthropic, OpenAI, ...) inside `packages/core`; never hard-code a model id outside configuration.

Design and research live in `docs/`:
- `docs/research/` - research reports (read the relevant one before starting a task)
- `docs/design/` - the design doc
- `docs/TASKS.md` - the shared task board

## How to pick and do work (multi-agent protocol)

1. Open `docs/TASKS.md` and pick the first task with `status: todo` whose `depends` are all `done` and whose `suits` matches you (or `any`).
2. Claim it: change its line to `status: claimed by <your-name> (<model>) <ISO time>` and save. Re-read the file a few seconds later to confirm nobody else claimed it at the same moment. If someone did, the earlier timestamp wins; pick another task.
3. Only touch the files and folders listed in the task's `owns`. If you need to change a file another task owns, add a note under that task instead of editing it.
4. When finished: run the task's `check`, then set `status: done by <your-name>` and add a one-line `result:` note (what changed, anything surprising).
5. If blocked: set `status: blocked - <reason>` and pick another task.
6. Commit your own task's files with a message starting with the task id, for example `T10: Lean checker`. Commit only files your task owns. Never commit secrets (`.env`, API keys).
7. Never rewrite another agent's done work without leaving a note on the task board.

Name yourself once per session, for example `opus-a` or `fable-a`, and use that name everywhere.

## Engineering rules

- Never use the em dash character. Use a plain hyphen.
- Long Markdown: one full sentence per line.
- TypeScript strict mode, pnpm workspace, ESM.
- Lint and tests must pass before a task is marked done; fix any failure you see even if another task caused it, and note it on the board.
- Never run anything destructive against shared state.
- Prefer quality, simplicity and long-term maintainability over development speed.
