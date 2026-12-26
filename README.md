# ProveIt

See it. Break it. Prove it.

ProveIt explains a math and science claim with a scrubbable visual, lets you explore it and try to break it, and then shows a team of AI agents proving it in Lean 4.
The Lean compiler is the only judge of whether a proof is correct.

## Repository layout

```text
apps/
  web/                      React + three.js web app (Explain, Explore, Solve)
packages/
  core/                     Engine: ports, agent runtime, template graph runner, pack schema
  providers-anthropic/      Model provider adapter for Anthropic
  providers-openai-compat/  Model provider adapter for any OpenAI-compatible server
  verifier-lean/            Lean checker and proof sessions
  source-local/             Loads problem packs from disk
  server/                   Local server that runs agents and streams events
problems/<id>/              One folder per problem: pack.json and narrative.md
lean/                       Lean 4 + Mathlib project used by the checker
config/models.yaml          Maps model roles (strong, fast, creative) to providers
scripts/                    Developer scripts
```

The core never imports a model vendor SDK.
Every vendor, checker and problem source is an adapter package, chosen in `config/models.yaml`.

## Getting started

Requirements: Node 24 or newer, pnpm 9, and Lean 4 through elan for the checker.

```bash
pnpm install
pnpm dev
```

The web app runs on http://localhost:5173.

Other commands:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Model API keys are read from environment variables (for example `ANTHROPIC_API_KEY`).
Never commit them; `.env` files are ignored.

## Running the checker safely

Build the Lean project once, then run the checker's tests against real Lean, attacks included:

```bash
cd lean && lake build REPL/repl MathsUI
```

```bash
LEAN_LIVE=1 pnpm vitest run --project @mathsui/verifier-lean
```

Lean can run programs while it compiles, so every proof is untrusted code.
The checker refuses source that runs code or reads files, and starts Lean without any API key in its environment.
That is a first line of defence and not a sandbox.
Before accepting proofs from strangers, run the checker in a container with no network, no secrets, a read-only file system, and memory and CPU limits.

## Documents

Design, research and the task board are in [docs/](docs/README.md).
