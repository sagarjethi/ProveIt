import type { RunEvent, RunMeta } from "../events/run-events.js";

/** RunStore port: append-only event log per run, replayable by any front end. */
export interface RunStore {
  create(meta: RunMeta): Promise<void>;
  append(event: RunEvent): Promise<void>;
  read(runId: string): Promise<RunEvent[]>;
  list(): Promise<RunMeta[]>;
}
