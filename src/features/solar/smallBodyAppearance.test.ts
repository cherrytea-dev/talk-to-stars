import { describe, expect, it } from "vitest";

import { SATELLITE_CATALOG_RECORDS } from "./satelliteCatalog";
import { getSmallBodyAppearanceProfile, SMALL_BODY_SHAPE_ARCHETYPES } from "./smallBodyAppearance";

describe("small-body appearance profiles", () => {
  it("keeps the same body's illustrative appearance stable", () => {
    const record = SATELLITE_CATALOG_RECORDS.find(({ id }) => id === "s-2009-s1");
    expect(record).toBeDefined();

    const first = getSmallBodyAppearanceProfile(record!);
    const second = getSmallBodyAppearanceProfile(record!);

    expect(second).toEqual(first);
    expect(first.appearanceEvidence).toBe("illustrative");
  });

  it("provides a dozen silhouette families and unique seeded variants", () => {
    const saturnProfiles = SATELLITE_CATALOG_RECORDS.filter(({ parentId }) => parentId === "saturn")
      .slice(0, 80)
      .map(getSmallBodyAppearanceProfile);

    expect(SMALL_BODY_SHAPE_ARCHETYPES).toHaveLength(12);
    expect(new Set(saturnProfiles.map(({ shape }) => shape.id)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(saturnProfiles.map(({ variantId }) => variantId)).size).toBe(
      saturnProfiles.length,
    );
  });

  it("does not present an unknown fallback radius as measured", () => {
    const unknownRadius = SATELLITE_CATALOG_RECORDS.find(
      (record) => record.physicalRadiusKm == null,
    );
    expect(unknownRadius).toBeDefined();
    expect(getSmallBodyAppearanceProfile(unknownRadius!).radiusEvidence).toBe("unknown");
  });
});
