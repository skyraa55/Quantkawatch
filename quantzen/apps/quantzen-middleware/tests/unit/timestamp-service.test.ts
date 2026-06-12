import { describe, expect, it } from "vitest";
import { isTimestampWithinWindow, timestampDelta } from "../../src/services/timestamp-service";

describe("timestamp service", () => {
  it("computes absolute deltas", () => {
    expect(timestampDelta(2000, 1000)).toBe(1000);
    expect(timestampDelta(1000, 2000)).toBe(1000);
  });

  it("checks skew window", () => {
    expect(isTimestampWithinWindow(4500, 5000)).toBe(true);
    expect(isTimestampWithinWindow(5100, 5000)).toBe(false);
  });
});
