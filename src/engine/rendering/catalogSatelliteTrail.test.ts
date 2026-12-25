import { Color, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import {
  CATALOG_SATELLITE_TRAIL_FRACTION,
  createCatalogSatelliteTrailBatchGeometry,
  findOrbitPathIndex,
} from "./catalogSatelliteTrail";

describe("catalog satellite trail batch", () => {
  const path = Array.from({ length: 33 }, (_, index) => {
    const angle = (index / 32) * Math.PI * 2;
    return new Vector3(Math.cos(angle) * 4, Math.sin(angle) * 2, 0);
  });

  const snapshot = (orbitCentre = new Vector3()) => ({
    path,
    currentOffset: path[8].clone(),
    orbitCentre,
    color: new Color("#88ccff"),
    headHalfWidth: 0.4,
  });

  it("packs short tapered trails for multiple moons into one geometry", () => {
    const geometry = createCatalogSatelliteTrailBatchGeometry([
      snapshot(),
      snapshot(new Vector3(10, 20, 30)),
    ]);
    const trailSegments = Math.round(32 * CATALOG_SATELLITE_TRAIL_FRACTION);

    expect(geometry.getAttribute("position").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("trailCentre").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("trailTangent").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("trailBaseHalfWidth").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("trailProgress").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("trailFallbackSide").count).toBe(trailSegments * 6 * 2);
    expect(geometry.getAttribute("color").count).toBe(trailSegments * 6 * 2);
  });

  it("tapers from a point to the configured head width", () => {
    const geometry = createCatalogSatelliteTrailBatchGeometry([snapshot()]);
    const widths = geometry.getAttribute("trailBaseHalfWidth");
    const progress = geometry.getAttribute("trailProgress");

    expect(progress.getX(0)).toBe(0);
    expect(progress.getX(progress.count - 1)).toBe(1);
    expect(widths.getX(0)).toBeCloseTo(0.4, 5);
    expect(widths.getX(widths.count - 1)).toBeCloseTo(0.4, 5);
  });

  it("stores catalog trails in absolute system coordinates", () => {
    const offset = new Vector3(10, 20, 30);
    const geometry = createCatalogSatelliteTrailBatchGeometry([snapshot(offset)]);
    const centres = geometry.getAttribute("trailCentre");
    const firstCentre = new Vector3().fromBufferAttribute(centres, 0);

    expect(firstCentre.x).toBeGreaterThan(5);
    expect(firstCentre.y).toBeGreaterThan(15);
    expect(firstCentre.z).toBeCloseTo(30, 5);
  });

  it("interpolates the moving head index between orbit samples", () => {
    const currentOffset = path[8].clone().lerp(path[9], 0.25);

    expect(findOrbitPathIndex(path, currentOffset)).toBeCloseTo(8.25, 5);
  });
});
