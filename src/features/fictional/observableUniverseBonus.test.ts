import { describe, expect, it } from "vitest";

import {
  L11_OBSERVER_EVENT,
  PLANCK_2018_L11_COSMOLOGY,
} from "../cosmology/observableUniverseCoordinates";
import {
  captureL11BonusEntrySnapshot,
  getL11RestoreState,
  L11_BONUS_SCENE_CONTRACT,
  type L11ScientificState,
} from "./observableUniverseBonus";

const STATE: L11ScientificState = {
  observerEventId: L11_OBSERVER_EVENT.id,
  cosmologyId: PLANCK_2018_L11_COSMOLOGY.id,
  radialMode: "lookback-time",
  radialRedshift: 1089.92,
  revealProgress: 1,
  cmbField: "observed",
  visibleLayerIds: ["cmb-temperature", "cmb-confidence-mask", "particle-horizon"],
  pointScale: 1.15,
  speed: 42,
  camera: {
    position: [12, -4, 8],
    quaternion: [0, 0.382683, 0, 0.92388],
    verticalFovDegrees: 58,
  },
  selectedObjectId: "cmb-temperature",
  hostChain: {
    superclusterBasinId: "laniakea",
    clusterScaleId: "nearby-cluster-volume",
    galaxyGroupId: "local-group",
    galaxyId: "milky-way",
    stellarNeighbourhoodId: "solar-neighbourhood",
    stellarSystemId: "sun",
  },
};

describe("L11bonus fictional scene contract", () => {
  it("keeps the rotating universe sphere between the viewer and static cats", () => {
    expect(L11_BONUS_SCENE_CONTRACT).toMatchObject({
      label: "FICTIONAL EASTER EGG",
      atlasLevel: null,
      scientificTelemetry: false,
      searchable: false,
      contributesToCatalogueCounts: false,
      composition: {
        cats: "static-background-image",
        observableUniverse: "planck-smica-textured-rotating-3d-sphere",
        nearToFar: ["viewer", "observable-universe-sphere", "cats-background"],
        rotationControl: "renderer-time-plus-pointer-drag",
        surfaceField: "selected-l11-planck-smica-display",
      },
    });
  });

  it("pins the selected full-frame meme asset without enabling production wiring", () => {
    expect(L11_BONUS_SCENE_CONTRACT.catsAsset).toMatchObject({
      localUrl: "/assets/fictional/l11bonus-four-cats.jpg",
      widthPixels: 1280,
      heightPixels: 978,
      byteSize: 229_695,
      sha256: "53a5ae4330370d9aed9d97da6c9899aec0073571cec91098406d61d78f46e425",
    });
    expect(L11_BONUS_SCENE_CONTRACT.transition).toMatchObject({
      requiresWorkingL11: true,
      productionWiringEnabled: true,
    });
  });

  it("captures an immutable L11 snapshot and restores an independent clone", () => {
    const mutableState = structuredClone(STATE);
    const snapshot = captureL11BonusEntrySnapshot(mutableState);
    Reflect.set(mutableState.camera.position, 0, 999);
    Reflect.apply(Array.prototype.push, mutableState.visibleLayerIds, ["cosmic-history-shells"]);
    mutableState.hostChain.galaxyId = "andromeda-galaxy";

    const restored = getL11RestoreState(snapshot);
    expect(restored).toEqual(STATE);
    expect(restored).not.toBe(snapshot.restoreState);
    expect(restored.camera).not.toBe(snapshot.restoreState.camera);
    expect(Object.isFrozen(snapshot.restoreState)).toBe(true);
    expect(Object.isFrozen(snapshot.restoreState.camera.position)).toBe(true);
  });

  it("rejects snapshots that cannot safely restore the scientific scene", () => {
    expect(() =>
      captureL11BonusEntrySnapshot({ ...STATE, observerEventId: "wrong-event" as never }),
    ).toThrow(/observer event/);
    expect(() =>
      captureL11BonusEntrySnapshot({
        ...STATE,
        visibleLayerIds: ["cmb-temperature", "cmb-temperature"],
      }),
    ).toThrow(/Duplicate L11 layer/);
    expect(() =>
      captureL11BonusEntrySnapshot({
        ...STATE,
        camera: { ...STATE.camera, quaternion: [0, 0, 0, 0] },
      }),
    ).toThrow(/quaternion/);
  });
});
