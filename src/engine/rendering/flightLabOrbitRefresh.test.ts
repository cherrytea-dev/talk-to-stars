import { Group, LineSegments, Mesh, Vector3 } from "three/webgpu";
import { expect, it, vi } from "vitest";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../features/atlas/atlasVisualPreferences";
import { calculateOrbitOffsetsById } from "../../features/solar/jplApproximate";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { getDisplayOrbitGuide } from "../../features/solar/solarScale";
import { FlightLab } from "./FlightLab";
import { createOrbitGuideGeometry } from "./orbitGuideDetail";

function path(id: string, date: Date) {
  return getDisplayOrbitGuide(
    SOLAR_OBJECTS_BY_ID.get(id)!,
    "overview",
    calculateOrbitOffsetsById(id, date, 512),
    () => undefined,
  ).points;
}

function guide(id: string) {
  const line = new LineSegments(createOrbitGuideGeometry(path(id, new Date("2025-01-01"))));
  line.userData.objectId = id;
  line.geometry.computeBoundingSphere();
  return line;
}

it("progressively refreshes the oldest visible guides and trails without replacing buffers", () => {
  const earth = guide("earth");
  const moon = guide("moon");
  const mars = guide("mars");
  mars.visible = false;
  moon.visible = false;
  const trail = { trail: new Mesh(), path: [] as Vector3[] };
  const date = new Date("2026-03-01");
  const positions = moon.geometry.getAttribute("position");
  const indices = moon.geometry.index;
  const pendingTrails = new Set();
  const lab = Object.assign(Object.create(FlightLab.prototype), {
    orbitsRoot: new Group().add(earth, moon, mars),
    orbitTrailsRoot: new Group().add(trail.trail),
    orbitTrailRuntimes: new Map([["moon", trail]]),
    pendingTrails,
    physicalPositions: new Map(),
    scaleMode: "overview",
    simulationTimeMs: date.getTime(),
    orbitGuideGeneration: 0,
    orbitGuideUpdateElapsed: 0,
    createOrbitalObservatoryOrbitGuides: vi.fn(),
  });

  lab.advanceOrbitGuides(0.25);
  lab.refreshOrbitGuides();
  expect(earth.userData.orbitGeneration).toBeUndefined();
  lab.advanceOrbitGuides(0.25);
  lab.refreshOrbitGuides();
  expect(earth.userData.orbitGeneration).toBe(1);
  expect(moon.userData.orbitGeneration).toBeUndefined();

  // A new period must not cause the first planet to starve a pending trail.
  lab.advanceOrbitGuides(0.5);
  lab.refreshOrbitGuides();
  expect(moon.userData.orbitGeneration).toBe(2);
  expect(pendingTrails.has(trail)).toBe(true);
  expect(moon.geometry.index).toBe(indices);
  expect(moon.geometry.getAttribute("position")).toBe(positions);
  expect(moon.geometry.boundingSphere).toBeNull();
  const expected = path("moon", date);
  expect(trail.path).toEqual(expected);
  expect(new Vector3().fromBufferAttribute(positions, 128).distanceTo(expected[128])).toBeLessThan(1e-6);
  expect(mars.userData.orbitGeneration).toBeUndefined();
  mars.visible = true;
  lab.refreshOrbitGuides();
  expect(mars.userData.orbitGeneration).toBe(2);
});

it("drains trail uploads across frames after the clock stops and skips hidden trails", () => {
  const trails = ["earth", "mars", "venus", "moon"].map((id) => ({
    definition: SOLAR_OBJECTS_BY_ID.get(id)!,
    path: path(id, new Date("2026-03-01")),
    trail: new Mesh(),
  }));
  const recordTrailBufferUpdate = vi.fn();
  const lab = Object.assign(Object.create(FlightLab.prototype), {
    atlasVisualSettings: DEFAULT_ATLAS_VISUAL_SETTINGS,
    orbitTrailsVisible: true,
    orbitTrailsRoot: new Group(),
    orbitTrailRuntimes: new Map(trails.map((runtime) => [runtime.definition.id, runtime])),
    pendingTrails: new Set(),
    trailUpdateElapsed: 1,
    originOffset: new Vector3(),
    updateSpacecraftTrails: vi.fn(),
    getOrbitTrailUpdateKey: () => "paused",
    getObjectDisplayPosition: () => new Vector3(1, 0, 0),
    getOrbitTrailHeadHalfWidth: () => 0.1,
    getAbsoluteCameraPosition: () => new Vector3(0, 0, 100),
    recordTrailBufferUpdate,
  });

  lab.updateOrbitTrails(2);
  expect(recordTrailBufferUpdate).toHaveBeenCalledTimes(2);
  trails[2].trail.visible = false;
  lab.updateOrbitTrails(4);
  expect(recordTrailBufferUpdate).toHaveBeenCalledTimes(3);
  expect(trails[2].trail.geometry.getAttribute("position")).toBeUndefined();
  expect(trails[3].trail.geometry.getAttribute("position")).toBeDefined();
  lab.updateOrbitTrails(4);
  expect(recordTrailBufferUpdate).toHaveBeenCalledTimes(3);
});
