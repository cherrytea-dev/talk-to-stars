import { describe, expect, it } from "vitest";

import { SATELLITE_CATALOG_RECORDS } from "../../features/solar/satelliteCatalog";
import { getSmallBodyAppearanceProfile } from "../../features/solar/smallBodyAppearance";
import { createSmallBodyGeometry } from "./smallBodyEncounterVisual";

describe("small-body encounter geometry", () => {
  it("builds deterministic but visibly distinct silhouettes", () => {
    const records = SATELLITE_CATALOG_RECORDS.filter(({ parentId }) => parentId === "saturn").slice(
      0,
      12,
    );
    const signatures = records.map((record) => {
      const geometry = createSmallBodyGeometry(getSmallBodyAppearanceProfile(record));
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const signature = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z]
        .map((value) => value.toFixed(3))
        .join(":");
      geometry.dispose();
      return signature;
    });

    expect(new Set(signatures).size).toBeGreaterThanOrEqual(9);
  });
});
