import { describe, expect, it } from "vitest";
import { reorderByIndex } from "./workflowReorder";

describe("reorderByIndex ADR-NX-038", () => {
  it("moves item forward and backward", () => {
    expect(reorderByIndex(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(reorderByIndex(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("no-ops on bad indexes", () => {
    const list = ["a", "b"];
    expect(reorderByIndex(list, 1, 1)).toBe(list);
    expect(reorderByIndex(list, -1, 0)).toBe(list);
    expect(reorderByIndex(list, 0, 9)).toBe(list);
  });
});
