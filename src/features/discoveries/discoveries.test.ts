import { describe, expect, it } from "vitest";
import { discoveries } from "./discoveries";
import { materializeCataloguedStellarSystem } from "../stellar/cataloguedStellarSystem";
import { evaluateCataloguedTopologyOffsets } from "../stellar/cataloguedTopologyMotion";
import { gaiaBinaries } from "../compact-objects/gaiaDormant";
import { NASA_EXOPLANET_SOURCE_SNAPSHOT } from "../stellar/nasaExoplanetCatalog";
import { GAIA14_ID } from "../stellar/gaia14";
import { PDS70_ID, dustProfile } from "../../engine/rendering/pds70Disk";
import { rayScale } from "./LensStudy";

describe("Recent discoveries", () => {
  it("binds the dated cards to available system overviews", () => {
    const dates = discoveries.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
    for (const e of discoveries) {
      expect(e.url).toMatch(/^https:\/\//);
      for (const t of e.targets ?? []) {
        if (t.id === "2026-ed138") continue;
        expect(materializeCataloguedStellarSystem(t.id)?.descriptor.id, t.id).toBe(t.id);
      }
    }
  });
  it("keeps all 24 orbit solutions barycentric, including both white dwarfs", () => {
    expect(gaiaBinaries).toHaveLength(24);
    for (const r of gaiaBinaries) {
      const s = materializeCataloguedStellarSystem(r.id + "-system")!;
      expect(s.stars).toHaveLength(1);
      expect(s.landmarks?.[0].id).toBe(r.id);
      const epoch = (r.astrometricOrbit!.periastronJD - 2440587.5) * 86400000;
      const distances = [0, 0.5, 1].map((f) => {
        const positions = evaluateCataloguedTopologyOffsets(
          s.topology,
          epoch + f * r.periodDays! * 86400000,
        );
        const a = positions.get("donor")!,
          b = positions.get("compact")!;
        for (const axis of ["xAu", "yAu", "zAu"] as const)
          expect(a[axis] * r.companionMassSolar! + b[axis] * r.compactMassSolar!).toBeCloseTo(0, 7);
        return Math.hypot(a.xAu, a.yAu, a.zAu);
      });
      expect(distances[2]).toBeCloseTo(distances[0], 6);
      expect(distances[1] / distances[0]).toBeCloseTo(
        (1 + r.eccentricity!) / (1 - r.eccentricity!),
        5,
      );
    }
  });
  it("uses the relative outer orbit of Gaia-14 and removes false positives", () => {
    const system = materializeCataloguedStellarSystem(GAIA14_ID)!;
    expect(system.stars).toHaveLength(2);
    expect(system.planets[0].semimajorAxisAu).toBeCloseTo(2.63, 2);
    expect(system.topology.orbits.every((o) => o.centreId === "AB")).toBe(true);
    expect(
      NASA_EXOPLANET_SOURCE_SNAPSHOT.rows.some(
        (r) => r[0] === "Kepler-1541 b" || r[0] === "Gliese 48 b",
      ),
    ).toBe(false);
  });
  it("places PDS 70 planets inside the main dust peak and maps the Einstein ring to the source", () => {
    const system = materializeCataloguedStellarSystem(PDS70_ID)!;
    expect(system.planets.map((p) => p.name)).toEqual(["PDS 70 b", "PDS 70 c", "PDS 70 e"]);
    expect(dustProfile(74)).toBeGreaterThan(dustProfile(60));
    expect(dustProfile(34)).toBeLessThan(0.01);
    expect(rayScale(1)).toBe(0);
    expect(rayScale(0.7)).toBeLessThan(0);
  });
});
