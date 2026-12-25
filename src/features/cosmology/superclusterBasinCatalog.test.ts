import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  GREAT_ATTRACTOR,
  LANIAKEA,
  LANIAKEA_BOUNDARY_POLYGON_CAPACITY,
  LANIAKEA_CF4_SNAPSHOT,
} from "./superclusterBasinCatalog";

describe("Laniakea CF4 snapshot", () => {
  it("keeps density, boundary and velocity in one reconstruction release", () => {
    expect(LANIAKEA_CF4_SNAPSHOT.basin.label).toBe(1);
    expect(LANIAKEA_CF4_SNAPSHOT.frame.spatialAxisOrder).toEqual(["SGZ", "SGY", "SGX"]);
    expect(LANIAKEA_CF4_SNAPSHOT.frame.vectorComponentOrder).toEqual(["SGZ", "SGY", "SGX"]);
    expect(LANIAKEA_CF4_SNAPSHOT.display.pointCount).toBeGreaterThan(4_000);
    expect(LANIAKEA_CF4_SNAPSHOT.display.flowPointCount).toBeGreaterThan(2_000);
    expect(LANIAKEA_CF4_SNAPSHOT.assets.boundary.sha256).toHaveLength(64);
    expect(LANIAKEA_CF4_SNAPSHOT.rights.status).toBe("source-site-citation-request");
    for (const asset of Object.values(LANIAKEA_CF4_SNAPSHOT.assets)) {
      const bytes = readFileSync(new URL(`../../../public${asset.url}`, import.meta.url));
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
    }
  });

  it("discloses both objects as inferred field entities", () => {
    expect(LANIAKEA.status).toBe("Inferred");
    expect(LANIAKEA.representation).toBe("velocity-field-watershed");
    expect(LANIAKEA).not.toHaveProperty("anchorSupergalacticMpcH");
    expect(LANIAKEA.distanceNote).toContain("viewing anchor, not a physical centre");
    expect(GREAT_ATTRACTOR.supergalacticMpcH).toEqual([-62, -8, 39]);
    expect(GREAT_ATTRACTOR.representation).toBe("reconstructed-flow-attractor");
  });

  it("keeps the runtime boundary buffer within the verified WebGPU budget", () => {
    expect(LANIAKEA_BOUNDARY_POLYGON_CAPACITY * 3).toBe(60_000);
  });
});
