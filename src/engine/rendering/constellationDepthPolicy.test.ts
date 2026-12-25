import { describe, expect, it } from "vitest";

import { CONSTELLATION_DEPTH_POLICY } from "./constellationDepthPolicy";

describe("constellation depth policy", () => {
  it("lets nearby opaque bodies occlude the distant sky layer", () => {
    expect(CONSTELLATION_DEPTH_POLICY).toEqual({
      depthTest: true,
      depthWrite: false,
    });
  });
});
