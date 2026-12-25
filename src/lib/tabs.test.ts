import { describe, expect, it } from "vite-plus/test";
import { nextTabIndex } from "./tabs";

describe("nextTabIndex", () => {
  it("moves right and wraps", () => {
    expect(nextTabIndex(0, 4, "ArrowRight")).toBe(1);
    expect(nextTabIndex(3, 4, "ArrowRight")).toBe(0);
  });

  it("moves left and wraps", () => {
    expect(nextTabIndex(2, 4, "ArrowLeft")).toBe(1);
    expect(nextTabIndex(0, 4, "ArrowLeft")).toBe(3);
  });

  it("ignores unrelated keys and empty groups", () => {
    expect(nextTabIndex(1, 4, "Enter")).toBeNull();
    expect(nextTabIndex(0, 0, "ArrowRight")).toBeNull();
  });
});
