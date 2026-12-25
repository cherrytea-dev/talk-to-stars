import { describe, expect, it } from "vitest";
import {
  CLUSTER_DISTANCE_SNAPSHOT,
  getClusterDistanceCandidates,
  selectClusterDistance,
} from "./clusterDistances";
import {
  CLUSTER_SCALE_GALAXIES,
  CLUSTER_SCALE_GALAXIES_BY_ID,
  CLUSTER_SCALE_RECORDS,
  CLUSTER_SCALE_STRUCTURES,
} from "./clusterScaleCatalog";
import { getGalaxyPosition } from "../cosmos/localGroupCatalog";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";

const m87 = CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-1316")!;

describe("individual cluster-galaxy SBF distances", () => {
  it("joins exact VCC/FCC identities and preserves native estimates without averaging", () => {
    expect(CLUSTER_DISTANCE_SNAPSHOT.measurements).toHaveLength(412);
    const candidates = getClusterDistanceCandidates(m87.id);
    expect(candidates).toHaveLength(2);
    expect(selectClusterDistance([...candidates].reverse())).toMatchObject({
      sourceId: "acs-2009",
      distanceMpc: 16.7,
      uncertaintyMpc: 0.6,
    });
    expect(candidates.find((row) => row.sourceId === "ngvs-2024")?.distanceMpc).toBe(16.72);
    expect(getClusterDistanceCandidates("NGC4486")).toEqual([]);
  });

  it("places matched objects at the published distances in both display modes", () => {
    expect(m87.radialCoordinateKind).toBe("individual-distance");
    expect(m87.distanceParsecs).toBe(16_700_000);
    expect(m87.distanceUncertaintyParsecs).toEqual({ plus: 600_000, minus: 600_000 });
    expect(getGalaxyPosition(m87).length() / PARSEC_DISPLAY_UNITS).toBeCloseTo(16_700_000, 5);
    const ngvsOnly = CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-167")!;
    expect(ngvsOnly.distanceMeasurement?.sourceId).toBe("ngvs-2024");
    expect(ngvsOnly.distanceParsecs).toBe(18_500_000);
    const fornax = CLUSTER_SCALE_GALAXIES_BY_ID.get("fcc-213")!;
    expect(fornax.distanceParsecs).toBe(20_900_000);
    expect(fornax.distanceUncertaintyParsecs?.plus).toBe(900_000);
  });

  it("retains q3 observations but uses an explicitly unresolved mean-distance fallback", () => {
    const galaxy = CLUSTER_SCALE_GALAXIES_BY_ID.get("vcc-92")!;
    expect(galaxy.distanceCandidates).toHaveLength(1);
    expect(galaxy.distanceCandidates[0].quality).toBe("q3");
    expect(galaxy.radialCoordinateKind).toBe("cluster-mean-plane");
    expect(galaxy.distanceParsecs).toBe(16_500_000);
    expect(galaxy.distanceUncertaintyParsecs).toBeUndefined();
    expect(galaxy.distanceNote).toContain("not used for placement");
  });

  it("preserves census, sky coordinates, membership and raw source distances", () => {
    expect(CLUSTER_SCALE_GALAXIES).toHaveLength(86);
    expect(CLUSTER_SCALE_GALAXIES.filter((row) => row.distanceMeasurement)).toHaveLength(63);
    for (const [id, measured] of [
      ["virgo-cluster", 55],
      ["fornax-cluster", 8],
    ] as const)
      expect(
        CLUSTER_SCALE_GALAXIES.filter((row) => row.clusterId === id && row.distanceMeasurement),
      ).toHaveLength(measured);
    for (const raw of CLUSTER_SCALE_RECORDS) {
      const galaxy = CLUSTER_SCALE_GALAXIES_BY_ID.get(raw.id)!;
      expect(galaxy.raDegrees).toBe(raw.astrometry.raDegrees);
      expect(galaxy.decDegrees).toBe(raw.astrometry.decDegrees);
      expect(galaxy.membership).toBe(raw.membership);
      expect(raw.radialCoordinate.kind).toBe("cluster-mean-plane");
      if (!galaxy.distanceMeasurement)
        expect(galaxy.distanceParsecs).toBe(raw.radialCoordinate.distanceMpc * 1_000_000);
      for (const measurement of galaxy.distanceCandidates) {
        if (measurement.raDegrees == null || measurement.decDegrees == null) continue;
        const separation =
          Math.hypot(
            (measurement.raDegrees - galaxy.raDegrees) *
              Math.cos((galaxy.decDegrees * Math.PI) / 180),
            measurement.decDegrees - galaxy.decDegrees,
          ) * 3600;
        expect(separation).toBeLessThan(120);
      }
    }
    expect(CLUSTER_SCALE_STRUCTURES[0].distanceNote).toContain("55/70");
    expect(CLUSTER_SCALE_STRUCTURES[1].distanceNote).toContain("8/16");
  });
});
