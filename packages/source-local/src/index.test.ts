import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PACK_IDS } from "@mathsui/core";
import { LocalPackSource } from "./index.js";

const root = fileURLToPath(new URL("../../../problems", import.meta.url));

describe("LocalPackSource", () => {
  const source = new LocalPackSource(root);

  it("validates and lists all five starter packs", async () => {
    const list = await source.list();
    expect(list.map((p) => p.id).sort()).toEqual([...PACK_IDS].sort());
  });

  it("rejects path traversal ids", async () => {
    await expect(source.get("../etc")).rejects.toThrow(/Invalid problem id/);
  });
});
