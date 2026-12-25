import { describe, expect, it } from "vitest";

import { evolvingWebRedshiftAtRadius } from "./evolvingCosmicWebPack";

describe("evolving cosmic web model", () => {
  it("maps observer radius monotonically onto the modelled past", () => {
    expect(evolvingWebRedshiftAtRadius(0)).toBe(0);
    expect(evolvingWebRedshiftAtRadius(0.5)).toBeGreaterThan(0);
    expect(evolvingWebRedshiftAtRadius(0.9)).toBeGreaterThan(evolvingWebRedshiftAtRadius(0.5));
    expect(evolvingWebRedshiftAtRadius(1)).toBe(3.5);
  });

  it("clamps positions outside the model radius", () => {
    expect(evolvingWebRedshiftAtRadius(-1)).toBe(0);
    expect(evolvingWebRedshiftAtRadius(2)).toBe(3.5);
  });
});
