import { describe, expect, it } from "vitest";
import { SIZE_OPTIONS, normalizeSizes } from "./productSizes";

describe("catalogue sizes", () => {
  it("keeps the existing size presets", () => {
    expect(SIZE_OPTIONS).toEqual([1,2,3,4,5,6,7,8,9,10,11,12]);
  });
  it("normalizes saved sizes without losing valid non-preset sizes", () => {
    expect(normalizeSizes([10, 8, 8, 13, null, "9", -1])).toEqual([8,10,13]);
    expect(normalizeSizes(undefined)).toEqual([]);
  });
});
