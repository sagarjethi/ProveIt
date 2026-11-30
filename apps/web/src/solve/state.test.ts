import { describe, expect, it } from "vitest";
import type { RunEvent } from "@mathsui/core";
import demo from "./demo-run.json";
import { elapsedSeconds, replay } from "./state";

const events = demo as unknown as RunEvent[];

describe("Solve run view", () => {
  it("replays the recorded Team run to a solved state", () => {
    const view = replay(events);
    expect(view.outcome).toBe("solved");
    expect(view.verdict?.status).toBe("accepted");
    expect(view.board.map((b) => b.status)).toEqual(["done", "done"]);
    expect([...view.nodes.values()].map((n) => n.status)).not.toContain("running");
    expect(view.costUsd).toBeGreaterThan(0);
    expect(elapsedSeconds(view)).toBeGreaterThan(0);
  });

  it("shows a running node part-way through", () => {
    const firstStart = events.findIndex((e) => e.type === "node_started");
    const view = replay(events, firstStart + 1);
    expect([...view.nodes.values()][0]?.status).toBe("running");
    expect(view.outcome).toBeUndefined();
  });
});
