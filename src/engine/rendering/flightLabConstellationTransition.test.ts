import { describe, expect, it } from "vitest";
import {
  Color,
  Group,
  Texture,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three/webgpu";
import { createAtlasTransition, type AtlasLevel } from "../../features/atlas/atlasLevels";
import {
  CONSTELLATION_FIGURE_STELLAR_OBJECTS,
  CONSTELLATION_SKY_STARS_BY_ID,
  getConstellationSkyStarPosition,
} from "../../features/cosmos/constellationSkyFigures";
import { ConstellationHighlightLayer } from "./ConstellationHighlightLayer";
import { RichCatalogueCrowdingGrid } from "../../features/stellar/richCatalogueCrowding";
import { FlightLab } from "./FlightLab";

function createFixture(scaleMode: "overview" | "true") {
  const definition = CONSTELLATION_FIGURE_STELLAR_OBJECTS[0];
  const position = new Vector3(0, 0, -1_000_000);
  const marker = new Sprite(new SpriteMaterial());
  const runtime = {
    definition,
    position,
    marker,
    pickProxy: new Mesh(),
    label: new Sprite(),
  };
  const layer = {
    curatedCount: 0,
    core: new InstancedMesh(new PlaneGeometry(), new MeshBasicMaterial(), 1),
    halo: new InstancedMesh(new PlaneGeometry(), new MeshBasicMaterial(), 1),
    positions: [position],
    objectIds: [definition.id],
    baseColors: [new Color("#ffffff")],
    apparentMagnitudes: new Float32Array([2]),
    displayPositions: [position.clone()],
    pointWeights: new Float32Array(1),
    screenX: new Float32Array(1),
    screenY: new Float32Array(1),
    densityEnergy: new Float32Array(1),
  };
  // Run the production visibility, sprite opacity and instance updates without a GPU.
  const lab = Object.assign(Object.create(FlightLab.prototype), {
    atlasLevel: "solar",
    scaleMode,
    localStellarSystemId: "sun",
    selectedId: "none",
    hostChain: { galaxyId: "milky-way", stellarSystemId: "sun" },
    stellarFrameTransition: null,
    cameraTransitionProgress: { solar: 0 },
    solarStellarTransition: createAtlasTransition("solar", "stellar", 0),
    stellarGalacticTransition: createAtlasTransition("stellar", "galactic", 0),
    constellationStarsVisible: true,
    stellarSpriteLayers: [layer],
    stellarRuntimes: new Map([[definition.id, runtime]]),
    stellarSystemLabels: new Map(),
    objectRuntimes: new Map(),
    camera: new PerspectiveCamera(52),
    originOffset: new Vector3(),
    container: { clientWidth: 1200, clientHeight: 900 },
    atlasVisualSettings: {
      constellation: { starDiameterPixels: 3.6, starBrightness: 1 },
      l3Stars: { radiusScale: 1, brightness: 1 },
    },
    richCatalogueCrowdingGrid: new RichCatalogueCrowdingGrid(),
    solarSystemAnchor: { visible: false },
    getAbsoluteCameraPosition: () => new Vector3(),
    getCurrentStellarHostPosition: () => null,
    getRuntimeStellarSystem: () => undefined,
    getRuntimeSystemForObject: () => undefined,
    getConstellationDisplayPosition: (_position: Vector3, output = new Vector3()) =>
      output.copy(position),
    getStellarMarkerRadiusFromPosition: () => 1,
  }) as {
    atlasLevel: AtlasLevel;
    solarStellarTransition: ReturnType<typeof createAtlasTransition>;
    localStellarSystemId: string;
    constellationStarsVisible: boolean;
    updateStellarObjects(): void;
    updateRichCatalogueStarAppearance(): void;
  };
  function sample(progress: number, level: AtlasLevel) {
    lab.atlasLevel = level;
    lab.solarStellarTransition = createAtlasTransition("solar", "stellar", progress);
    lab.updateRichCatalogueStarAppearance();
    lab.updateStellarObjects();
    const core = new Color(0);
    const halo = new Color(0);
    if (layer.core.count) layer.core.getColorAt(0, core);
    if (layer.halo.count) layer.halo.getColorAt(0, halo);
    return {
      count: layer.core.count,
      local: marker.material.opacity,
      core: core.r * layer.core.material.opacity,
      halo: halo.r * layer.halo.material.opacity,
      coreSize: layer.core.instanceMatrix.array[0],
      haloSize: layer.halo.instanceMatrix.array[0],
    };
  }
  return { lab, sample, runtime };
}

describe("constellation L2/L3 light handoff", () => {
  it("omits inactive catalogue instances locally and restores them on each approach", () => {
    const { sample, runtime } = createFixture("overview");
    expect(sample(0, "planetary").count).toBe(0);
    expect(runtime.marker.visible && runtime.pickProxy.visible).toBe(true);
    expect(sample(0.5, "solar").count).toBe(1);
    expect(sample(1, "stellar").count).toBe(1);
    expect(sample(0.0001, "solar").count).toBe(0);
    expect(sample(0.5, "solar").core).toBeGreaterThan(0);
  });

  it.each(["overview", "true"] as const)(
    "keeps light and footprint continuous when the semantic level switches in %s",
    (mode) => {
      const { sample } = createFixture(mode);
      const before = sample(0.8, "solar");
      const after = sample(0.8, "stellar");
      expect(after).toEqual(before);
      expect(before.local).toBeGreaterThan(0);
      expect(before.core).toBeGreaterThan(0);
      const adjacent = sample(0.8001, "stellar");
      expect(Math.abs(adjacent.core - before.core)).toBeLessThan(0.001);
      expect(Math.abs(adjacent.halo - before.halo)).toBeLessThan(0.001);
      const start = sample(0, "solar");
      const middle = sample(0.5, "solar");
      const end = sample(1, "stellar");
      expect(start.core).toBe(0);
      expect(start.halo).toBe(0);
      expect(middle.local).toBeCloseTo(start.local / 2);
      expect(end.local).toBe(0);
      expect(end.core).toBeGreaterThan(middle.core);
      expect(middle.coreSize).toBe(end.coreSize);
      expect(middle.haloSize).toBe(end.haloSize);
    },
  );

  it.each(["body", "planetary", "solar"] as const)(
    "hides background figure stars in external %s frames and restores them on return",
    (level) => {
      const { lab, sample, runtime } = createFixture("overview");
      lab.localStellarSystemId = "alpha-centauri";
      expect(sample(0.5, level)).toMatchObject({ local: 0, core: 0, halo: 0 });
      expect(runtime.marker.visible).toBe(false);
      expect(runtime.pickProxy.visible).toBe(false);

      lab.localStellarSystemId = runtime.definition.id;
      sample(0, level);
      expect(runtime.pickProxy.visible).toBe(true);

      lab.localStellarSystemId = "sun";
      expect(sample(0, level).local).toBeGreaterThan(0);
    },
  );

  it("fades in the catalogue even when local constellation markers are hidden", () => {
    const { lab, sample } = createFixture("overview");
    lab.constellationStarsVisible = false;
    expect(sample(0, "solar").core).toBe(0);
    const middle = sample(0.5, "solar");
    expect(middle.local).toBe(0);
    expect(middle.core).toBeGreaterThan(0);
    expect(sample(0.5, "stellar")).toEqual(middle);
  });
});

describe("active constellation annotation across L2 and L3", () => {
  function annotationFixture(scaleMode: "overview" | "true") {
    const highlight = new ConstellationHighlightLayer(new Texture(), () => {
      const label = new Sprite(new SpriteMaterial());
      label.userData.labelAspect = 0.3;
      return label;
    });
    highlight.setFigure("constellation-ori", performance.now() - 1000);
    const camera = new PerspectiveCamera(95, 1.5, 0.001, 1e15);
    const positions = new Map(
      highlight.stars.map(({ id }) => [
        id,
        getConstellationSkyStarPosition(CONSTELLATION_SKY_STARS_BY_ID.get(id)!),
      ]),
    );
    const root = new Group();
    root.add(highlight.root);
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      atlasLevel: "solar",
      scaleMode,
      localStellarSystemId: "sun",
      constellationFiguresVisible: true,
      constellationFiguresRoot: root,
      constellationFigureSegments: [],
      constellationSkyFigureSegments: [],
      constellationSkyFigureLabels: [],
      constellationSkyStarPositions: positions,
      constellationHighlight: highlight,
      atlasVisualSettings: { constellation: { lineBrightness: 1 } },
      camera,
      originOffset: new Vector3(),
      container: { clientWidth: 1200, clientHeight: 800 },
      getAbsoluteCameraPosition: () => camera.position.clone(),
    }) as {
      atlasLevel: AtlasLevel;
      constellationFiguresVisible: boolean;
      updateConstellationLayers(): void;
      getConstellationDisplayPosition(position: Vector3): Vector3;
    };
    return { lab, highlight, camera, positions, root };
  }

  it.each(["overview", "true"] as const)(
    "keeps the selected figure visible and attached to its projected stars in %s",
    (mode) => {
      const { lab, highlight, camera, positions, root } = annotationFixture(mode);
      camera.position.set(0, 0, 1_200_000);
      lab.updateConstellationLayers();
      const before = Array.from(highlight.lines.geometry.getAttribute("position").array);
      lab.atlasLevel = "stellar";
      lab.updateConstellationLayers();
      expect(root.visible && highlight.root.visible).toBe(true);
      expect(Array.from(highlight.lines.geometry.getAttribute("position").array)).toEqual(before);
      for (const distance of [30_000_000, 1_000_000_000]) {
        camera.position.z = distance;
        lab.updateConstellationLayers();
        expect(highlight.activeId).toBe("constellation-ori");
        expect(highlight.root.visible).toBe(true);
        expect(highlight.lines.material.opacity).toBeGreaterThan(0.9);
        expect(highlight.stars.some((s) => s.label.visible)).toBe(true);
        for (const { id, halo } of highlight.stars) {
          expect(
            halo.position.distanceTo(lab.getConstellationDisplayPosition(positions.get(id)!)),
          ).toBeLessThan(0.001);
        }
      }
      highlight.dispose();
    },
  );

  it("retains clear and figure-toggle behavior without enabling highlights beyond L3", () => {
    const { lab, highlight } = annotationFixture("overview");
    for (const level of ["galactic", "local-group", "local-volume"] as const) {
      lab.atlasLevel = level;
      lab.updateConstellationLayers();
      expect(highlight.root.visible).toBe(false);
    }
    lab.atlasLevel = "stellar";
    lab.constellationFiguresVisible = false;
    lab.updateConstellationLayers();
    expect(highlight.root.visible).toBe(false);
    lab.constellationFiguresVisible = true;
    lab.updateConstellationLayers();
    expect(highlight.root.visible).toBe(true);
    highlight.clear();
    lab.updateConstellationLayers();
    expect(highlight.root.visible).toBe(false);
    highlight.dispose();
  });
});
