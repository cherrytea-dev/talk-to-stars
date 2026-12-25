import { describe, expect, it, vi } from "vitest";
import {
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Line3,
  PointLight,
  Mesh,
  PerspectiveCamera,
  Sprite,
  Vector3,
} from "three/webgpu";

import { FlightLab } from "./FlightLab";
import { createOrbitTrailMaterial } from "./orbitTrailMaterial";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../features/atlas/atlasVisualPreferences";
import {
  materializeGalacticCentreSystem,
  GALACTIC_CENTRE_SYSTEM_ID,
} from "../../features/galactic-centre/galacticCentreSystems";
import {
  materializeCataloguedExoplanetSystem,
  searchCataloguedExoplanetSystems,
} from "../../features/stellar/cataloguedExoplanetSystem";
import type { MaterializedCataloguedStellarSystem } from "../../features/stellar/cataloguedStellarSystemTypes";
import type { StellarObject } from "../../features/stellar/stellarCatalog";
import { KNOWN_STELLAR_SYSTEMS } from "../../features/stellar/stellarSystemCatalog";
import { getCurrentSystemStars } from "../../features/celestial/currentCelestialSystemSelectors";
import { icrsDistanceToDisplayPosition } from "../../features/stellar/coordinates";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";

interface OrbitRuntime {
  systemId: string;
  centreNodeId?: string;
  projectedOrbiterNodeId?: string;
  orbitId?: string;
  orbit: LineSegments;
  trail?: {
    mesh: Mesh<BufferGeometry, ReturnType<typeof createOrbitTrailMaterial>>;
    path: readonly Vector3[];
    color: Color;
  };
}

function createLab() {
  const state = {
    atlasVisualSettings: {
      ...DEFAULT_ATLAS_VISUAL_SETTINGS,
      orbit: { ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit, trailEnabled: true },
    },
    atlasLevel: "solar",
    scaleMode: "overview",
    localStellarSystemId: GALACTIC_CENTRE_SYSTEM_ID,
    timePaused: true,
    simulationTimeMs: Date.UTC(2025, 0, 1),
    originOffset: new Vector3(),
    absoluteCameraPosition: new Vector3(),
    camera: new PerspectiveCamera(60, 1, 0.1, 1e20),
    container: { clientHeight: 800 },
    worldRoot: new Group(),
    stellarComponentOrbitsRoot: new Group(),
    stellarOrbitTrailsRoot: new Group(),
    stellarOrbitRuntimes: [] as OrbitRuntime[],
    stellarRuntimes: new Map<string, { definition: StellarObject; position: Vector3 }>(),
    visualOrbitScales: new Map(),
    stellarSystemLights: new Map(),
    stellarSystemLabels: new Map(),
    cataloguedStellarSystems: new Map(),
    cataloguedNodePositions: new Map<string, Map<string, Vector3>>(),
    exoplanetRuntimes: new Map(),
    exoplanetOrbitsRoot: new Group(),
    sunLight: new PointLight(),
    syncExoplanetSurfaceTextures: vi.fn(),
    galacticLandmarkRuntimes: new Map(),
    promotedGaiaSourceIds: new Set(),
    orbitsVisible: false,
    orbitTrailsVisible: true,
    humanMadeObjectsVisible: true,
    // Stellar trails must work while the Solar System renderer is dormant.
    solarRuntimeDormant: true,
    stellarTrailUpdateElapsed: Number.POSITIVE_INFINITY,
    lastStellarTrailUpdateKey: null as string | null,
    trailBufferUpdates: 0,
    trailBufferReallocations: 0,
    trailBufferUploadedBytes: 0,
    options: {},
    createLabel: () => new Sprite(),
    updateKnownStellarSystems: vi.fn(),
    updateStellarObjects: vi.fn(),
    createExoplanetRuntime: vi.fn(),
    getStellarSystemScreenFraction: () => 1,
    addStellarObject(definition: StellarObject) {
      this.stellarRuntimes.set(definition.id, { definition, position: new Vector3() });
    },
  };
  return Object.assign(Object.create(FlightLab.prototype), state) as typeof state & {
    addCataloguedStellarSystem(
      system: MaterializedCataloguedStellarSystem,
      refresh: boolean,
    ): boolean;
    createKnownStellarSystems(): void;
    createCataloguedOrbitLine(
      relation: MaterializedCataloguedStellarSystem["topology"]["orbits"][number],
      color: Color,
    ): LineSegments;
    registerStellarOrbit(runtime: OrbitRuntime): void;
    updateStellarOrbitTrails(frameSeconds: number): void;
  };
}

function createGalacticCentreLab() {
  const lab = createLab();
  const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
  expect(lab.addCataloguedStellarSystem(system, false)).toBe(true);
  const anchor = system.anchorPosition;
  lab.originOffset.copy(
    icrsDistanceToDisplayPosition(anchor.raDegrees, anchor.decDegrees, anchor.distanceParsecs),
  );
  lab.camera.position.set(0, 0, 1e7);
  const sync = (scale = 1) => {
    const offsets = system.evaluateOffsets!(system.topology, lab.simulationTimeMs);
    const point = (nodeId: string) => {
      const offset = offsets.get(nodeId)!;
      return new Vector3(offset.xAu, offset.yAu, offset.zAu).multiplyScalar(AU_DISPLAY_UNITS);
    };
    for (const runtime of lab.stellarOrbitRuntimes) {
      const centre = point(runtime.centreNodeId!);
      runtime.orbit.position.copy(centre);
      runtime.orbit.scale.setScalar(scale);
      const star = lab.stellarRuntimes.get(runtime.orbit.userData.objectId)!;
      star.position.copy(
        point(star.definition.id)
          .sub(centre)
          .multiplyScalar(scale)
          .add(centre)
          .add(lab.originOffset),
      );
    }
  };
  sync();
  return { lab, system, sync };
}

function trailHead(runtime: OrbitRuntime) {
  const mesh = runtime.trail!.mesh;
  const positions = mesh.geometry.getAttribute("position");
  const count = mesh.geometry.drawRange.count;
  return new Vector3()
    .fromBufferAttribute(positions, count - 1)
    .add(new Vector3().fromBufferAttribute(positions, count - 2))
    .multiplyScalar(0.5)
    .multiply(mesh.scale)
    .add(mesh.position);
}

function expectOnGuide(runtime: OrbitRuntime, local: Vector3) {
  const path = runtime.trail!.path;
  const offset = local.clone().sub(runtime.orbit.position).divideScalar(runtime.orbit.scale.x);
  const distance = Math.min(
    ...path
      .slice(1)
      .map((end, i) =>
        new Line3(path[i], end)
          .closestPointToPoint(offset, true, new Vector3())
          .distanceTo(offset),
      ),
  );
  // A sampled guide approximates the ellipse with straight chords.
  expect(distance).toBeLessThan(Math.max(...path.map((p) => p.length())) * 0.0001);
}

describe("stellar motion trails", () => {
  it("uses admitted S-star sky-frame paths and attaches each head in both display modes", () => {
    const { lab, system, sync } = createGalacticCentreLab();
    expect(lab.stellarOrbitTrailsRoot.children).toHaveLength(system.stars.length);
    for (const mode of ["overview", "true"]) {
      lab.scaleMode = mode;
      lab.simulationTimeMs += 100 * 86_400_000;
      sync();
      lab.updateStellarOrbitTrails(0.2);
      expect(lab.stellarOrbitTrailsRoot.visible).toBe(true);
      for (const runtime of lab.stellarOrbitRuntimes) {
        const trail = runtime.trail!;
        expect(trail.mesh.visible).toBe(true);
        const sourcePath = system.orbitPaths!.get(runtime.orbitId!)!;
        const sample = sourcePath[47];
        expect(
          trail.path[47].distanceTo(
            new Vector3(sample.xAu, sample.yAu, sample.zAu).multiplyScalar(AU_DISPLAY_UNITS),
          ),
        ).toBeLessThan(0.1);
        const star = lab.stellarRuntimes.get(runtime.orbit.userData.objectId)!;
        expect(
          trailHead(runtime).distanceTo(star.position.clone().sub(lab.originOffset)),
        ).toBeLessThan(0.2);
      }
    }
  });

  it("keeps tails independent of orbit guides and hides them outside the local system", () => {
    const { lab } = createGalacticCentreLab();
    lab.stellarComponentOrbitsRoot.visible = false;
    lab.updateStellarOrbitTrails(0.2);
    expect(lab.stellarOrbitTrailsRoot.visible).toBe(true);
    expect(lab.trailBufferUploadedBytes).toBeGreaterThan(0);
    lab.orbitTrailsVisible = false;
    lab.updateStellarOrbitTrails(0.2);
    expect(lab.stellarOrbitTrailsRoot.visible).toBe(false);
    lab.orbitTrailsVisible = true;
    lab.localStellarSystemId = "sun";
    lab.updateStellarOrbitTrails(0.2);
    expect(lab.stellarOrbitRuntimes.every(({ trail }) => !trail!.mesh.visible)).toBe(true);
    lab.atlasLevel = "stellar";
    lab.updateStellarOrbitTrails(0.2);
    expect(lab.stellarOrbitTrailsRoot.visible).toBe(false);
  });

  it("preserves scaled layout and rebased heads, honors settings, and reuses paused geometry", () => {
    const { lab, sync } = createGalacticCentreLab();
    sync(3);
    lab.updateStellarOrbitTrails(0.2);
    const runtime = lab.stellarOrbitRuntimes[0];
    const trail = runtime.trail!;
    const star = lab.stellarRuntimes.get(runtime.orbit.userData.objectId)!;
    expect(trailHead(runtime).distanceTo(star.position.clone().sub(lab.originOffset))).toBeLessThan(
      0.2,
    );
    const initialCount = trail.mesh.geometry.drawRange.count;
    const positions = trail.mesh.geometry.getAttribute("position");
    const updates = lab.trailBufferUpdates;
    lab.updateStellarOrbitTrails(1);
    expect(lab.trailBufferUpdates).toBe(updates);
    lab.atlasVisualSettings.orbit.trailLengthPercent = 5;
    lab.atlasVisualSettings.orbit.trailOpacity = 0.3;
    lab.updateStellarOrbitTrails(0.2);
    expect(trail.mesh.geometry.drawRange.count).toBeLessThan(initialCount);
    expect(trail.mesh.material.opacity).toBe(0.3);
    expect(trail.mesh.geometry.getAttribute("position")).toBe(positions);
    const shift = new Vector3(4000, -2000, 7000);
    lab.originOffset.add(shift);
    lab.camera.position.sub(shift);
    for (const orbit of lab.stellarOrbitRuntimes) orbit.orbit.position.sub(shift);
    lab.updateStellarOrbitTrails(0.2);
    expect(trailHead(runtime).distanceTo(star.position.clone().sub(lab.originOffset))).toBeLessThan(
      0.2,
    );
  });

  it("keeps PH1 Aa and Ab on their own guides as their common centre moves", () => {
    const lab = createLab();
    const system = materializeCataloguedExoplanetSystem(
      searchCataloguedExoplanetSystems("PH1")[0].id,
    )!;
    lab.localStellarSystemId = system.descriptor.id;
    lab.addCataloguedStellarSystem(system, false);
    const anchor = system.anchorPosition;
    lab.originOffset.copy(
      icrsDistanceToDisplayPosition(anchor.raDegrees, anchor.decDegrees, anchor.distanceParsecs),
    );
    lab.orbitsVisible = true;
    const updatePositions = Object.getPrototypeOf(lab).updateKnownStellarSystems.bind(lab);
    for (const mode of ["true", "overview"]) {
      lab.scaleMode = mode;
      for (const frame of [0, 1, 2]) {
        lab.timePaused = frame === 0;
        lab.simulationTimeMs += frame === 0 ? 0 : (30 * 86_400_000) / 60;
        updatePositions();
        const centre = lab.cataloguedNodePositions
          .get(system.descriptor.id)!
          .get("msc-subsystem-A")!;
        lab.camera.position.copy(centre).sub(lab.originOffset).z += 1000;
        lab.updateStellarOrbitTrails(frame === 0 ? 0.2 : 1 / 60);
        const pair = lab.stellarOrbitRuntimes.filter(
          (r) => r.centreNodeId === "msc-subsystem-A" && r.trail,
        );
        expect(pair).toHaveLength(2);
        for (const runtime of pair) {
          expect(runtime.orbit.visible).toBe(true);
          const star = lab.stellarRuntimes.get(runtime.orbit.userData.objectId)!;
          const local = star.position.clone().sub(lab.originOffset);
          expect(trailHead(runtime).distanceTo(local)).toBeLessThan(0.002);
          expectOnGuide(runtime, local);
        }
      }
    }
  });

  it("reuses existing component guides when loading any curated system from the planet catalogue", () => {
    const lab = createLab();
    for (const { id } of KNOWN_STELLAR_SYSTEMS) {
      for (const star of getCurrentSystemStars(id)) lab.addStellarObject(star);
    }
    lab.createKnownStellarSystems();
    for (const { id } of KNOWN_STELLAR_SYSTEMS) {
      const system = materializeCataloguedExoplanetSystem(id);
      if (!system) continue;
      const before = lab.stellarOrbitRuntimes.filter((guide) => guide.systemId === id);
      const label = lab.stellarSystemLabels.get(id);
      expect(lab.addCataloguedStellarSystem(system, false)).toBe(true);
      const after = lab.stellarOrbitRuntimes.filter((guide) => guide.systemId === id);
      expect(after).toHaveLength(before.length);
      expect(lab.stellarSystemLabels.get(id)).toBe(label);
    }
  });

  it("keeps the inner binary, Proxima and its planets aligned after catalogue loading", () => {
    const lab = createLab();
    const id = "alpha-centauri";
    const system = materializeCataloguedExoplanetSystem(id)!;
    lab.localStellarSystemId = id;
    lab.simulationTimeMs = Date.parse("2026-12-01T12:48:44.144Z");
    lab.orbitsVisible = true;
    for (const star of getCurrentSystemStars(id)) lab.addStellarObject(star);
    lab.createKnownStellarSystems();
    const update = Object.getPrototypeOf(lab).updateKnownStellarSystems.bind(lab);
    const anchor = system.anchorPosition;
    lab.originOffset.copy(
      icrsDistanceToDisplayPosition(anchor.raDegrees, anchor.decDegrees, anchor.distanceParsecs),
    );
    update();
    const original = system.stars.map(({ id }) => lab.stellarRuntimes.get(id)!.position.clone());
    expect(lab.addCataloguedStellarSystem(system, false)).toBe(true);
    const guides = lab.stellarOrbitRuntimes.filter((guide) => guide.systemId === id);
    expect(guides.map(({ orbit }) => orbit.userData.objectId).sort()).toEqual(
      system.stars.map(({ id }) => id).sort(),
    );
    expect(lab.stellarOrbitTrailsRoot.children).toHaveLength(3);
    update();
    system.stars.forEach(({ id }, index) => {
      expect(lab.stellarRuntimes.get(id)!.position.distanceTo(original[index])).toBeLessThan(1e-6);
    });
    for (const mode of ["overview", "true"]) {
      lab.scaleMode = mode;
      for (const year of [2026, 2046]) {
        lab.simulationTimeMs = Date.UTC(year, 11, 1);
        update();
        lab.updateStellarOrbitTrails(0.2);
        for (const guide of guides) {
          expect(guide.orbit.visible).toBe(true);
          const star = lab.stellarRuntimes.get(guide.orbit.userData.objectId)!;
          const local = star.position.clone().sub(lab.originOffset);
          expect(trailHead(guide).distanceTo(local)).toBeLessThan(0.2);
          expectOnGuide(guide, local);
        }
        const positions = lab.cataloguedNodePositions.get(id)!;
        const centre = positions.get(system.topology.rootNodeId)!;
        const proxima = positions.get("gaia-proxima-centauri")!;
        expect(proxima.distanceTo(centre) / AU_DISPLAY_UNITS).toBeGreaterThan(12_500);
        const a = lab.stellarRuntimes.get("alpha-centauri-a")!.position.clone().sub(centre);
        const b = lab.stellarRuntimes.get("alpha-centauri-b")!.position.clone().sub(centre);
        expect(a.distanceTo(b) / AU_DISPLAY_UNITS).toBeLessThan(36);
        expect(a.multiplyScalar(1.1055).addScaledVector(b, 0.9373).length()).toBeLessThan(1e-6);
        expect(system.planets).toHaveLength(2);
        for (const planet of system.planets) {
          const radius = positions.get(planet.id)!.distanceTo(proxima) / AU_DISPLAY_UNITS;
          expect(radius).toBeGreaterThan(0);
          expect(radius).toBeLessThan(mode === "true" ? 0.1 : 4_000);
        }
      }
    }
  });

  it("draws the modelled outer Epsilon Indi B orbit and carries Ba/Bb with its centre", () => {
    const lab = createLab();
    const id = "nea:system:eps ind a";
    lab.localStellarSystemId = id;
    for (const star of getCurrentSystemStars(id)) lab.addStellarObject(star);
    lab.createKnownStellarSystems();
    const guides = lab.stellarOrbitRuntimes.filter((r) => r.systemId === id);
    const outer = guides.find((r) => r.orbitId?.includes("subsystem-B-around-msc-root"))!;
    expect(outer).toBeDefined();
    expect(outer.trail).toBeUndefined();
    lab.orbitsVisible = true;
    const updatePositions = Object.getPrototypeOf(lab).updateKnownStellarSystems.bind(lab);
    for (const mode of ["true", "overview"]) {
      lab.scaleMode = mode;
      let previousCentre: Vector3 | undefined;
      for (const year of [2025, 2028, 2031]) {
        lab.simulationTimeMs = Date.UTC(year, 0, 1);
        updatePositions();
        const positions = lab.cataloguedNodePositions.get(id)!;
        const root = positions.get(id)!;
        const centre = positions.get("epsilon-indi-b-barycentre")!;
        expect(outer.orbit.visible).toBe(true);
        expect(outer.orbit.position.distanceTo(root)).toBeLessThan(0.00001);
        const outerOffset = centre.clone().sub(root);
        expect(outerOffset.length() / AU_DISPLAY_UNITS).toBeCloseTo(1322.675, 2);
        if (previousCentre) expect(centre.distanceTo(previousCentre)).toBeGreaterThan(0);
        previousCentre = centre.clone();
        const inner = guides.filter((r) => r.centreNodeId === "epsilon-indi-b-barycentre");
        expect(inner).toHaveLength(2);
        const [ba, bb] = ["epsilon-indi-ba", "epsilon-indi-bb"].map((key) =>
          lab.stellarRuntimes.get(key)!.position.clone().sub(centre),
        );
        expect(ba.clone().multiplyScalar(0.05).addScaledVector(bb, 0.03).length()).toBeLessThan(
          0.00001,
        );
        for (const guide of inner)
          expect(guide.orbit.position.distanceTo(centre)).toBeLessThan(0.00001);
      }
    }
  });

  it("adds trails for known binary components while excluding projected separations", () => {
    const lab = createLab();
    for (const system of KNOWN_STELLAR_SYSTEMS) {
      for (const star of getCurrentSystemStars(system.id)) lab.addStellarObject(star);
    }
    lab.createKnownStellarSystems();
    const binaries = lab.stellarOrbitRuntimes.filter(({ orbit }) =>
      ["alpha-centauri-a", "alpha-centauri-b"].includes(orbit.userData.objectId),
    );
    expect(binaries).toHaveLength(2);
    expect(
      binaries.every(
        ({ trail }) => trail?.path.length && trail.mesh.parent === lab.stellarOrbitTrailsRoot,
      ),
    ).toBe(true);
    const starId = binaries[0].orbit.userData.objectId;
    const projected: OrbitRuntime = {
      systemId: "projected-system",
      projectedOrbiterNodeId: starId,
      orbit: new LineSegments(),
    };
    projected.orbit.userData.objectId = starId;
    lab.registerStellarOrbit(projected);
    expect(projected.trail).toBeUndefined();
  });
});
