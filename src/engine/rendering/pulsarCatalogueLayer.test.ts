import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { PulsarCatalogueLayer } from "./pulsarCatalogueLayer";
import { NEUTRON_STAR_SPATIAL_OBJECTS } from "../../features/neutron-stars/neutronStarCatalog";
import { getStellarPosition } from "../../features/stellar/stellarCatalog";
import {
  pulsarMarkerBrightness,
  pulsarMarkerRhythm,
  pulsarMarkersVisible,
  pulsarMarkerDiameterPixels,
} from "../../features/neutron-stars/pulsarMarkerPolicy";

describe("pulsar catalogue markers", () => {
  it("batches the entire spatial catalogue without per-object geometry or haloes", () => {
    const layer = new PulsarCatalogueLayer(NEUTRON_STAR_SPATIAL_OBJECTS);
    expect(layer.mesh.count).toBe(4429);
    expect(layer.mesh.children).toHaveLength(0);
    expect(layer.mesh.material.depthWrite).toBe(false);
    expect(layer.mesh.material.contextNode).toBeNull(); // retain instanced rendering
    expect(layer.mesh.material.map).toBeNull(); // analytic point, no stellar disk texture
    expect(layer.mesh.geometry.getAttribute("pulsarPhase").count).toBe(4429);
  });

  it("uses bounded, deterministic, independent display rhythms", () => {
    const ids = NEUTRON_STAR_SPATIAL_OBJECTS.slice(0, 80).map((s) => s.id);
    expect(new Set(ids.map((id) => pulsarMarkerRhythm(id).phase)).size).toBe(80);
    for (const id of ids) {
      expect(pulsarMarkerRhythm(id).hertz).toBeGreaterThanOrEqual(0.45);
      expect(pulsarMarkerRhythm(id).hertz).toBeLessThan(0.95);
      const samples = Array.from({ length: 120 }, (_, i) => pulsarMarkerBrightness(id, i / 30));
      expect(Math.min(...samples)).toBeGreaterThanOrEqual(0.12);
      expect(Math.max(...samples)).toBeLessThanOrEqual(1);
      expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.8);
    }
    expect(pulsarMarkersVisible("galactic", "milky-way", false)).toBe(true);
    expect(pulsarMarkersVisible("galactic", "small-magellanic-cloud", false)).toBe(true);
    expect(pulsarMarkersVisible("local-group", "milky-way", false)).toBe(false);
    expect(pulsarMarkersVisible("galaxy-cluster", "milky-way", false)).toBe(false);
    expect(pulsarMarkersVisible("galactic", "andromeda-galaxy", false)).toBe(false);
  });

  it("keeps a faint pulse selectable, then removes its pick during the 3D handoff", () => {
    const star = NEUTRON_STAR_SPATIAL_OBJECTS[0];
    const layer = new PulsarCatalogueLayer([star]);
    const camera = new PerspectiveCamera(50, 1, 0.01, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(new Vector3());
    const origin = getStellarPosition(star);
    layer.update(camera, origin, 256, 256, true, 2.8, () => ({ opacity: 1 }));
    expect(layer.pick(128, 128)?.id).toBe(star.id);
    expect(layer.visibleCount).toBe(1);
    layer.update(camera, origin, 256, 256, true, 2.8, () => ({ opacity: 0 }));
    expect(layer.pick(128, 128)).toBeUndefined();
    layer.update(camera, origin, 256, 256, false, 2.8, () => ({ opacity: 1 }));
    expect(layer.mesh.visible).toBe(false);
    expect(layer.visibleCount).toBe(0);
    expect(layer.pick(128, 128)).toBeUndefined();
  });

  it("keeps a subpixel galactic core and the same angular footprint away from screen centre", () => {
    expect(pulsarMarkerDiameterPixels(1, true)).toBeCloseTo(0.95);
    expect(pulsarMarkerDiameterPixels(0.5, true)).toBeGreaterThan(0.95);
    expect(pulsarMarkerDiameterPixels(0.5, true)).toBeLessThan(1.6);
    const star = NEUTRON_STAR_SPATIAL_OBJECTS[0];
    const layer = new PulsarCatalogueLayer([star]);
    const origin = getStellarPosition(star);
    const camera = new PerspectiveCamera(90, 1, 0.01, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(new Vector3());
    layer.update(camera, origin, 256, 256, true, 0.95, () => ({ opacity: 1 }));
    const first = layer.mesh.instanceMatrix.array.slice();
    layer.update(camera, origin, 256, 256, true, 0.95, () => ({
      position: origin.clone().add(new Vector3(8, 0, 0)),
      opacity: 1,
    }));
    expect(layer.mesh.instanceMatrix.array[0]).toBeCloseTo(first[0]);
    expect(layer.pick(230.4, 128)?.id).toBe(star.id);
    const nearby: Vector3[] = [];
    layer.forEachNear(210, 128, 24, (_, __, point) => nearby.push(point));
    expect(nearby[0].toArray()).toEqual([8, 0, 0]);
    layer.update(camera, origin, 256, 256, true, 0.95, () => ({
      position: origin.clone().add(new Vector3(20, 0, 0)),
      opacity: 1,
    }));
    expect(layer.visibleCount).toBe(0);
  });
});
