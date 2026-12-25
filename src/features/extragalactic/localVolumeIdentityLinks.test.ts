import { describe, expect, it } from "vitest";
import { LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID } from "./localGroupCatalogSnapshot";
import { LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID } from "./localVolumeCatalogSnapshot";
import { LOCAL_VOLUME_GALAXIES } from "./localVolumeRuntimeCatalog";
import { LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID } from "./localGroupRuntimeGalaxyCatalog";
import { resolveGalaxyIdentity } from "./localVolumeIdentityLinks";
import { icrsDistanceToDisplayPosition } from "../stellar/coordinates";

describe("curated cross-catalogue Sagittarius identity", () => {
  it("validates the extended-object sky match while preserving both distance measurements", () => {
    const a = LOCAL_VOLUME_CATALOGUE_RECORDS_BY_ID.get("ungc-sag-dsph")!;
    const b = LOCAL_GROUP_CATALOGUE_RECORDS_BY_ID.get("mcconnachie-sagittarius-dsph")!;
    const direction = (record: typeof a | typeof b) =>
      icrsDistanceToDisplayPosition(
        record.astrometry.raDegrees,
        record.astrometry.decDegrees,
        1,
      ).normalize();
    const separationArcmin = ((direction(a).angleTo(direction(b)) * 180) / Math.PI) * 60;
    expect(separationArcmin).toBeLessThan(b.morphology.halfLightRadiusArcmin! * 0.02);
    expect(a.radialCoordinate.distanceParsecs).toBe(20000);
    expect(b.radialCoordinate.distanceParsecs).toBe(26000);
    expect(LOCAL_VOLUME_GALAXIES.some((g) => g.id === a.id)).toBe(false);
    const canonical = LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get(b.id)!;
    expect(canonical.distanceParsecs).toBe(26000);
    expect(canonical.aliases).toContain("Sag dSph");
    expect(resolveGalaxyIdentity(a.id)).toBe(canonical.id);
    expect(resolveGalaxyIdentity("mcconnachie-andromeda-i")).toBe("mcconnachie-andromeda-i");
  });
});
