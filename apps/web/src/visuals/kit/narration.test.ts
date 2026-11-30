import { describe, expect, it } from "vitest";
import { forSpeech } from "./narration";

describe("forSpeech", () => {
  it("spells out sums so they are read as arithmetic", () => {
    expect(forSpeech("then 1 + 3 = 4, then 4 + 5 = 9.")).toBe("then 1 plus 3 equals 4, then 4 plus 5 equals 9.");
  });

  it("reads an ellipsis as 'and so on'", () => {
    expect(forSpeech("the first n odd numbers (1 + 3 + 5 + ...) gives")).toContain("and so on");
  });

  it("separates a coefficient from its letter", () => {
    expect(forSpeech("That is 2n + 1 blocks")).toContain("2 n");
  });

  it("leaves ordinary sentences alone", () => {
    const line = "Every bond has two ends.";
    expect(forSpeech(line)).toBe(line);
  });
});
