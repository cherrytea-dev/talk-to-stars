import { describe, expect, it } from "vitest";

import { getGaiaPointSizePixels, shouldMaterializeGaiaSource } from "./gaiaInteraction";

describe("Gaia interaction policy", () => {
  it("keeps hover read-only and materializes only an activated source", () => {
    expect(shouldMaterializeGaiaSource("hover")).toBe(false);
    expect(shouldMaterializeGaiaSource("activate")).toBe(true);
  });

  it("uses the same point size before and after materialization", () => {
    expect(getGaiaPointSizePixels(true)).toBe(1.45);
    expect(getGaiaPointSizePixels(false)).toBe(1);
  });
});
