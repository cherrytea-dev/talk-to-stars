import { describe, expect, it } from "vitest";

import { SOLAR_OBJECTS } from "../../features/solar/solarCatalog";
import { SOLAR_VISUALS } from "../../features/solar/solarVisualCatalog";
import { getSolarBodyNaturalMaterialColor, getSolarOrbitTrailColor } from "./solarAppearance";

describe("Solar catalog appearance", () => {
  it("keeps every textureless object's catalog color", () => {
    for (const object of SOLAR_OBJECTS) {
      const hasSurfaceTexture = Boolean(SOLAR_VISUALS[object.id]?.surface);
      const resolved = getSolarBodyNaturalMaterialColor(object.color, hasSurfaceTexture);

      expect(resolved).toBe(hasSurfaceTexture ? "#ffffff" : object.color);
    }
  });

  it("colors every orbit-trail head from its object instead of a shared service cyan", () => {
    for (const object of SOLAR_OBJECTS) {
      expect(getSolarOrbitTrailColor(object.color)).toBe(object.color);
    }
  });
});
