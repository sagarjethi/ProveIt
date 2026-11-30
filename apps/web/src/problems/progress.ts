import { useSyncExternalStore } from "react";
import type { ProblemId } from "@mathsui/core";
import { MODES, type Mode } from "../shell/router";

/**
 * Per-viewer progress, kept in localStorage on this device only. It is a convenience
 * (what to continue, which steps are done), never a gate: every step is always open.
 */

const KEY = "mathsui.progress.v1";
const CHANGED = "mathsui:progress";

export interface ProgressRecord {
  /** Steps the viewer has opened. */
  readonly modes: readonly Mode[];
  /** ISO time of the last visit. */
  readonly lastAt: string;
}

export type Progress = Partial<Record<ProblemId, ProgressRecord>>;

function read(): Progress {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Progress) : {};
  } catch {
    return {};
  }
}

/** Record that the viewer opened `mode` of problem `id`. Safe to call on every step change. */
export function recordVisit(id: ProblemId, mode: Mode): void {
  try {
    const all = read();
    const previous = all[id];
    const modes = previous?.modes.includes(mode) ? previous.modes : [...(previous?.modes ?? []), mode];
    window.localStorage.setItem(KEY, JSON.stringify({ ...all, [id]: { modes, lastAt: new Date().toISOString() } }));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the app works without it.
  }
}

let cachedRaw: string | null | undefined;
let cached: Progress = {};

function snapshot(): Progress {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = read();
  }
  return cached;
}

const EMPTY: Progress = {};

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

/** How many of the steps have been opened. */
export function stepsDone(record: ProgressRecord | undefined): number {
  return MODES.filter((mode) => record?.modes.includes(mode)).length;
}

/** The first step not yet opened, or the first step once all are done. */
export function nextStep(record: ProgressRecord | undefined): Mode {
  return MODES.find((mode) => !record?.modes.includes(mode)) ?? MODES[0];
}

/** The problem most recently visited, if any. */
export function lastVisited(progress: Progress): ProblemId | undefined {
  let best: [ProblemId, string] | undefined;
  for (const [id, record] of Object.entries(progress) as [ProblemId, ProgressRecord][]) {
    if (!best || record.lastAt > best[1]) best = [id, record.lastAt];
  }
  return best?.[0];
}
