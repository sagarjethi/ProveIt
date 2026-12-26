# Architecture: a modular, model-agnostic solver

Status: draft, 2026-11-30.
This document fixes the module boundaries before any code is written.
The full design doc (T02) builds on it once research is in.

## The one rule

The core never knows which AI model, which proof checker, which problem source or which front end it is talking to.
It only knows interfaces (ports).
Every concrete thing (Claude, GPT, Gemini, a local Ollama model, Lean, Left to Solve, the web app) is an adapter that plugs into a port.
Adapters are chosen by configuration at one place (the composition root), never by `if` statements inside the core.

Why: the user wants freedom to mix models (for example Claude for the lead, another vendor for helpers, a local model for the scout), to add other checkers or problem sources later, and to add front ends such as a CLI or a Claude Code repo without touching the engine.
Teams of different models also tend to find different proof ideas, so mixing models is a feature, not just flexibility.

## Layers

```
            front ends:   apps/web    cli (later)    mcp server for Claude Code (later)
                               \          |              /
                                packages/server (composition root, HTTP + WebSocket)
                                          |
                                 packages/core (domain + ports + runner)
                                          |
   adapters:  providers/anthropic   providers/openai-compat   verifier/lean   source/local-packs   source/lefttosolve
```

Dependency direction is strictly downward-into-core: adapters import core types; core imports no adapter.
This is enforced by package boundaries (each adapter is its own workspace package) and by a lint rule that forbids `packages/core` from importing any other workspace package.

## Ports (interfaces owned by core)

### ModelProvider
Talks to one model vendor.
- `id`, `listModels()` with capabilities per model: tool calling, streaming, reasoning/thinking, context window, price per million input and output tokens.
- `run(request) -> AsyncIterable<ModelEvent>`: messages, tool definitions, limits in; text deltas, tool calls, usage and stop reason out, in one normalised event format.
- Adapters translate vendor quirks (tool-call formats, thinking blocks, stop reasons) into that format.
- First adapters: `anthropic` (official Anthropic SDK) and `openai-compat` (covers OpenAI, OpenRouter, Ollama, vLLM, LM Studio and any server speaking that protocol).
  Gemini or others are new packages later, with zero core changes.

### Agent runtime (in core, provider-independent)
Our own tool loop: send messages, run requested tools, append results, repeat until done or the budget runs out.
It is written once against `ModelProvider`, so every role works with every vendor that supports tool calling.
We deliberately do not build on a vendor-specific agent harness (such as the Claude Agent SDK), because that would tie the loop to one vendor.
Every run has a token and money budget enforced here, using the provider's price table.

### Tool
`{ name, description, inputSchema (zod), run(input, ctx) }`.
Tools are defined once and offered to any model.
Starter tools: `lean.check`, `lean.goals`, `library.search` (Mathlib lemma search), `board.read`, `board.take`, `board.done`, `board.dead`, `notes.post`.

### Verifier
`check(problem, proofFile) -> Verdict` where a verdict is accepted, rejected with structured errors, or shortcut-used.
First adapter: `verifier/lean` (compile, axiom check, banned-lemma check).
The port leaves room for other checkers later (Isabelle, Coq, or a "certified computation" checker for science problems), each declaring the trust level it gives.

### ProblemSource
`list()`, `get(id)`, and optional `lease`, `heartbeat`, `release`, `submit`.
Adapters: `source/local-packs` (folders under `problems/`) now; `source/lefttosolve` (desk HTTP API and pull requests) later.

### RunStore and events
Every run is an append-only log of typed events (node started, tool called, lemma done, check passed, cost update, human approval needed).
Stored as JSONL per run, so any run can be replayed in the UI - useful for a reliable demo.
Front ends never call into the engine's internals; they subscribe to events and send commands.

### Visual engines (front end side)
A registry maps an engine id (for example `number-world`, `graph-playground`, `physics-sandbox`) to a component plus a level-config schema.
A problem pack names an engine and carries its level config, so adding a problem needs no code, and adding an engine needs no pack-format change.
The LLM that writes level configs goes through `ModelProvider` like everything else.

## Templates are data

A template is a graph file (YAML or JSON): nodes are roles (scout, splitter, helper, checker, lead, human-gate), edges are hand-offs, and each node names a model role (`fast`, `strong`, `creative`) rather than a model.
A separate `models.config` maps model roles to `provider + model`, for example `strong -> anthropic/claude-opus-5-5`, `fast -> anthropic/claude-haiku-5-5`, or `fast -> openai-compat/<local model>`.
So swapping vendors is a config change, and a new solving strategy is a new graph file.

## What this buys us

- Any model or mix of models, chosen per role, per run.
- New checker, problem source or front end = one new adapter package.
- The core is testable with fake adapters (fake model that replays a script, fake verifier), so the engine has fast deterministic tests that need no API keys and no Lean install.
- Replayable runs for demos and debugging.

## Risks and how we handle them

- Models differ in tool-calling quality: capability flags plus a per-model conformance test (does it call tools correctly on a fixed script) before it can be assigned a role.
- Lowest-common-denominator trap: the normalised event format keeps optional fields (thinking, cache usage) so strong providers are not dumbed down.
- Over-engineering for a hackathon: only two provider adapters, one verifier and one source are built now; the rest are just ports with no code.
