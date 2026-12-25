import { describe, expect, it } from "vitest";
import { Line, Vector3 } from "three/webgpu";

import type { DesiEdrBinaryPack } from "../../features/cosmology/desiEdrBinaryPack";
import type { EvolvingCosmicWebPack } from "../../features/cosmology/evolvingCosmicWebPack";
import { PARSEC_DISPLAY_UNITS } from "../../features/stellar/coordinates";
import {
  buildCosmologicalSurveyTracerBuffers,
  buildEvolvingWebBuffers,
  buildProductionMorphologyBuffers,
  CosmologicalSurveyLayer,
  getCosmologicalSurveyPointSize,
  getEvolvingWebPointSize,
  getL9ToL10BridgeWeight,
  isPointIncludedInWebVariant,
  type CosmologicalSurveyManifest,
} from "./CosmologicalSurveyLayer";

const webPack: EvolvingCosmicWebPack = {
  header: {
    schemaVersion: 2,
    pointCount: 4,
    edgeCount: 1,
    seed: 1,
    maximumRedshift: 3.5,
    radiusParsecs: 6_952_946_894.50677,
    roleCounts: { diffuse: 1, filament: 1, node: 1, constrained: 1 },
  },
  points: [
    { x: 0.1, y: 0, z: 0, density: 0.2, redshift: 0.1, role: "diffuse" },
    { x: 0, y: 0.2, z: 0, density: 0.6, redshift: 1.4, role: "filament" },
    { x: 0, y: 0, z: 0.3, density: 1, redshift: 3.5, role: "node" },
    { x: 0.04, y: 0.02, z: 0, density: 0.8, redshift: 0.1, role: "constrained" },
  ],
  edges: new Float32Array([0.1, 0, 0, 0, 0.2, 0]),
};

const pack: DesiEdrBinaryPack = {
  header: {
    schemaVersion: 1,
    tracerCount: 4,
    sourceRecordCount: 16,
    sampleModulo: 4,
    rosetteCount: 1,
    sourceSha256: "a".repeat(64),
    minimumRedshift: 0.1,
    maximumRedshift: 2,
  },
  tracers: ["QSO", "ELG", "LRG", "BGS"].map((tracer, index) => ({
    targetId: String(index + 1),
    raDegrees: 10 + index,
    decDegrees: 20,
    redshift: 0.1 + index * 0.5,
    xGlyr: 0.2 + index,
    yGlyr: 0.1,
    zGlyr: 0.1,
    tracer: tracer as "QSO" | "ELG" | "LRG" | "BGS",
    rosette: 0,
    lookbackTimeGyr: 1 + index,
  })),
};

const manifest: CosmologicalSurveyManifest = {
  snapshotId: "fixture",
  source: { catalogue: "DESI fixture", version: "1", licence: "CC-BY-4.0", sha256: "a".repeat(64) },
  selection: { footprint: "one rosette", randomCatalogueIncluded: false, limitation: "fixture" },
  sampling: { modulo: 4 },
  shells: [{ redshift: 0.1, lookbackTimeGyr: 1, source: "derived" }],
  rosettes: [
    {
      id: 0,
      sourceRecords: 16,
      centreIcrsDegrees: { ra: 10, dec: 20 },
      angularRadiusDegrees: 1.8,
      minimumRedshift: 0.1,
      maximumRedshift: 2,
    },
  ],
  summary: {
    sourceRecords: 16,
    displayTracers: 4,
    rosettes: 1,
    minimumRedshift: 0.1,
    maximumRedshift: 2,
    sourceCounts: { QSO: 4, ELG: 4, LRG: 4, BGS: 4 },
    displayCounts: { QSO: 1, ELG: 1, LRG: 1, BGS: 1 },
  },
};

describe("CosmologicalSurveyLayer", () => {
  it("keeps tracer classes in separate GPU point buffers", () => {
    const buffers = buildCosmologicalSurveyTracerBuffers(pack);
    expect(buffers.QSO).toHaveLength(3);
    expect(buffers.ELG).toHaveLength(3);
    expect(buffers.LRG).toHaveLength(3);
    expect(buffers.BGS).toHaveLength(3);
    expect([...buffers.QSO]).not.toEqual([...buffers.ELG]);
  });

  it("builds one flyable morphology with independent warm and radial DESI colours", () => {
    const morphology = {
      seed: 1,
      scaleCount: 1,
      wallPositions: new Float32Array([0.1, 0, 0, 0.8, 0, 0]),
      filamentPositions: new Float32Array([0, 0.3, 0]),
      nodePositions: new Float32Array([0, 0, 0.6]),
    };
    const buffers = buildProductionMorphologyBuffers(
      morphology,
      pack,
      [],
      webPack.header.radiusParsecs,
    );

    expect(buffers.sampleCount).toBe(4);
    expect(buffers.roles.wall.positions).toHaveLength(6);
    expect(buffers.roles.filament.positions).toHaveLength(3);
    expect(buffers.roles.node.positions).toHaveLength(3);
    expect(
      buffers.roles.wall.positions[0] / (0.1 * webPack.header.radiusParsecs * PARSEC_DISPLAY_UNITS),
    ).toBeCloseTo(1, 5);
    expect([...buffers.roles.wall.desiColors]).not.toEqual([...buffers.roles.wall.warmColors]);
    expect(buffers.observedReplacements.QSO).toHaveLength(0);
  });

  it("loads lazily, follows the floating origin and exposes source counts", async () => {
    const layer = new CosmologicalSurveyLayer(async () => ({ pack, manifest, webPack }));
    await layer.preload();
    layer.update({ weight: 0.5, originOffset: new Vector3(4, 5, 6) });

    expect(layer.getLoadState()).toEqual({
      status: "ready",
      sourceRecordCount: 16,
      displayTracerCount: 4,
      rosetteCount: 1,
      modelPointCount: 4,
    });
    expect(layer.root.visible).toBe(true);
    expect(layer.root.position.toArray()).toEqual([-4, -5, -6]);
    expect(layer.root.getObjectByName("desi-rosette-footprint")?.visible).toBe(false);
    expect(layer.getVisibleSampleCount()).toBe(8);
    layer.setTracerVisible("QSO", false);
    expect(layer.getVisibleSampleCount()).toBe(7);
    layer.update({
      weight: 1,
      originOffset: new Vector3(),
      mode: "visual",
      observedVisible: false,
    });
    expect(layer.getVisibleSampleCount()).toBe(3);
    layer.setTracerVisible("QSO", true);
    expect(layer.getVisibleSampleCount()).toBe(3);
    layer.update({
      weight: 1,
      originOffset: new Vector3(),
      mode: "scientific",
      modelVisible: false,
    });
    expect(layer.root.getObjectByName("desi-rosette-footprint")?.visible).toBe(false);
    const shells = layer.root.getObjectByName("desi-lookback-shells")!;
    expect(shells.visible).toBe(true);
    const shell = shells.children[0] as Line;
    expect(shell.type).toBe("Line");
    const positions = shell.geometry.getAttribute("position");
    expect(positions.count).toBe(49);
    expect(new Vector3().fromBufferAttribute(positions, 48)).toEqual(
      new Vector3().fromBufferAttribute(positions, 0),
    );
    expect(layer.getVisibleModelSampleCount()).toBe(0);
    expect(layer.getVisibleSampleCount()).toBe(4);
    layer.dispose();
  });

  it("switches the observed overlay to cells far from the beams and restores individual positions on approach", async () => {
    const layer = new CosmologicalSurveyLayer(async () => ({
      pack,
      manifest,
      webPack,
      observedCells: [
        ["QSO", 1, 2, 4, 10, 20, 1],
        ["ELG", 2, 3, 5, 11, 20, 1],
      ],
    }));
    await layer.preload();
    const near = buildCosmologicalSurveyTracerBuffers(pack).QSO;
    const view = {
      position: new Vector3().fromArray(near),
      verticalFovDegrees: 60,
      heightPixels: 800,
    };
    const update = (observedVisible = true) =>
      layer.update({
        weight: 1,
        originOffset: view.position.clone(),
        mode: "scientific",
        modelVisible: false,
        observedVisible,
        surveyView: view,
      });
    update();
    expect(layer.getVisibleSampleCount()).toBe(4);
    view.position.setScalar(-1e19);
    update();
    expect(layer.getVisibleSampleCount()).toBe(2);
    expect(layer.getObservedDetail()).toBe("aggregate");
    expect(layer.root.getObjectByName("desi-qso-tracers")?.visible).toBe(false);
    expect(layer.root.getObjectByName("desi-qso-observed-cells")?.visible).toBe(true);
    layer.setTracerVisible("QSO", false);
    expect(layer.getVisibleSampleCount()).toBe(1);
    update(false);
    expect(layer.getVisibleSampleCount()).toBe(0);
    expect(layer.getObservedDetail()).toBeNull();
    view.position.fromArray(near);
    update();
    expect(layer.getObservedDetail()).toBe("individual");
    expect(layer.getVisibleSampleCount()).toBe(3);
    layer.dispose();
  });

  it("builds separate epoch-coloured buffers for all simulated roles", () => {
    const buffers = buildEvolvingWebBuffers(webPack);
    expect(buffers.diffuse.positions).toHaveLength(3);
    expect(buffers.filament.positions).toHaveLength(3);
    expect(buffers.node.positions).toHaveLength(3);
    expect(buffers.constrained.positions).toHaveLength(3);
    expect(
      buffers.diffuse.positions[0] / (0.1 * webPack.header.radiusParsecs * PARSEC_DISPLAY_UNITS),
    ).toBeCloseTo(1, 5);
    expect([...buffers.diffuse.colors]).not.toEqual([...buffers.node.colors]);
    for (const role of ["diffuse", "filament", "node", "constrained"] as const) {
      const [red, green, blue] = buffers[role].colors;
      expect(red).toBeGreaterThan(green);
      expect(green).toBeGreaterThan(blue);
    }
  });

  it("exposes volume, density-ridge and thin-slice studies from the same model pack", () => {
    const ridges = buildEvolvingWebBuffers(webPack, "ridges");
    expect(ridges.diffuse.positions).toHaveLength(0);
    expect(ridges.filament.positions).toHaveLength(3);
    expect(ridges.node.positions).toHaveLength(3);

    const slice = buildEvolvingWebBuffers(webPack, "slice");
    expect(slice.diffuse.positions).toHaveLength(3);
    expect(slice.filament.positions).toHaveLength(3);
    expect(slice.node.positions).toHaveLength(0);
    expect(isPointIncludedInWebVariant(webPack.points[2], "slice")).toBe(false);
  });

  it("scales points consistently for Atlas and normalized lab views", () => {
    expect(getCosmologicalSurveyPointSize(2, 1)).toBeGreaterThan(
      getCosmologicalSurveyPointSize(1, 1),
    );
    expect(getCosmologicalSurveyPointSize(1, 0.001)).toBeCloseTo(
      getCosmologicalSurveyPointSize(1, 1) * 0.001,
    );
    expect(getEvolvingWebPointSize("node", 1, 1)).toBeGreaterThan(
      getEvolvingWebPointSize("diffuse", 1, 1),
    );
  });

  it("uses 2MRS samples only as the L9-to-L10 transition bridge", () => {
    expect(getL9ToL10BridgeWeight(0.2)).toBe(1);
    expect(getL9ToL10BridgeWeight(0.67)).toBeCloseTo(0.5, 5);
    expect(getL9ToL10BridgeWeight(1)).toBe(0);
  });
});
