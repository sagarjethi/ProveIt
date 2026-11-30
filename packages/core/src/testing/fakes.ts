import type { ModelEvent, ModelInfo, ModelProvider, ModelRequest } from "../ports/model.js";
import type { CheckRequest, Verdict, Verifier } from "../ports/verifier.js";
import type { RunStore } from "../ports/run-store.js";
import type { RunEvent, RunMeta } from "../events/run-events.js";

export const FAKE_MODEL: ModelInfo = {
  id: "fake-1",
  displayName: "Fake model",
  contextWindow: 100_000,
  maxOutputTokens: 4_000,
  capabilities: { toolCalling: true, streaming: true, reasoning: false },
  pricing: { inputPerMTok: 1, outputPerMTok: 2 },
};

/** Replays scripted turns: each call to run() consumes the next script entry. */
export class ScriptedModelProvider implements ModelProvider {
  readonly id = "fake";
  readonly requests: ModelRequest[] = [];
  private turn = 0;

  constructor(private readonly script: ModelEvent[][]) {}

  async listModels(): Promise<ModelInfo[]> {
    return [FAKE_MODEL];
  }

  async *run(request: ModelRequest): AsyncIterable<ModelEvent> {
    this.requests.push(structuredClone(request));
    const events = this.script[this.turn++];
    if (!events) {
      yield { type: "stop", reason: "error", detail: "script exhausted" };
      return;
    }
    for (const event of events) yield event;
  }
}

/** Accepts a submission iff it contains `marker`; flags banned names found in the text. */
export class FakeVerifier implements Verifier {
  readonly id = "fake";
  readonly trust = "kernel-checked" as const;
  readonly requests: CheckRequest[] = [];

  constructor(private readonly marker = "QED") {}

  async check(request: CheckRequest): Promise<Verdict> {
    this.requests.push(request);
    const used = request.bannedConstants.filter((name) => request.source.includes(name));
    const ok = request.source.includes(this.marker);
    const status = !ok ? "rejected" : used.length > 0 ? "shortcut" : "accepted";
    return {
      status,
      trust: this.trust,
      diagnostics: ok ? [] : [{ severity: "error", message: "unsolved goals", line: 1 }],
      axioms: ok ? ["propext"] : [],
      usedBannedConstants: used,
      durationMs: 1,
      summary: status,
    };
  }
}

export class InMemoryRunStore implements RunStore {
  private readonly metas = new Map<string, RunMeta>();
  private readonly events = new Map<string, RunEvent[]>();

  async create(meta: RunMeta): Promise<void> {
    this.metas.set(meta.runId, meta);
    this.events.set(meta.runId, []);
  }

  async append(event: RunEvent): Promise<void> {
    const list = this.events.get(event.runId);
    if (!list) throw new Error(`unknown run ${event.runId}`);
    list.push(event);
  }

  async read(runId: string): Promise<RunEvent[]> {
    return [...(this.events.get(runId) ?? [])];
  }

  async list(): Promise<RunMeta[]> {
    return [...this.metas.values()];
  }
}
