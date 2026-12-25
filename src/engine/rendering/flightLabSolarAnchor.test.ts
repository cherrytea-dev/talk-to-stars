import { describe, expect, it, vi } from "vitest";
import { Object3D, PerspectiveCamera, Vector3 } from "three/webgpu";

import type { AtlasLevel } from "../../features/atlas/atlasLevels";
import { PARSEC_DISPLAY_UNITS } from "../../features/stellar/coordinates";
import { FlightLab } from "./FlightLab";

describe("Sun label across dormant atlas transitions", () => {
  it.each(["overview", "true"])("keeps SUN hidden when entering L7 in %s mode", (scaleMode) => {
    const sun = {
      definition: { id: "sun", type: "star" },
      mesh: new Object3D(),
      pickProxy: new Object3D(),
      label: new Object3D(),
      axis: new Object3D(),
    };
    const cameraPosition = new Vector3(0, 0, 11_000_000 * PARSEC_DISPLAY_UNITS);
    // Exercise the real transition without constructing a GPU renderer. Both
    // runtimes are already dormant after leaving the galaxy on earlier levels.
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      atlasLevel: "local-volume",
      scaleMode,
      selectedId: "local-volume",
      hostChain: { galaxyId: "milky-way", stellarSystemId: "sun" },
      camera: new PerspectiveCamera(52),
      container: { clientHeight: 900 },
      solarRuntimeDormant: true,
      stellarRuntimeDormant: true,
      objectRuntimes: new Map([["sun", sun]]),
      galaxyRuntimes: new Map(),
      galacticLandmarkRuntimes: new Map(),
      cataloguedSystemApproach: { update: vi.fn() },
      controller: { mode: "flight" },
      getAbsoluteCameraPosition: () => cameraPosition,
      getCurrentStellarHostPosition: () => null,
      getNearestExternalStellarHost: () => null,
      getRuntimeSystemForObject: () => undefined,
      getStellarSystemScreenFraction: () => undefined,
      getStellarHostDiameterPixels: () => undefined,
      getLocalAtlasMetrics: () => null,
      updateSkyAppearance: vi.fn(),
      updateStellarAppearance: vi.fn(),
      orbitsRoot: new Object3D(),
      orbitTrailsRoot: new Object3D(),
      spacecraftTrailsRoot: new Object3D(),
      asteroidBelt: new Object3D(),
      solarSystemAnchor: new Object3D(),
      solarSystemAnchorHalo: new Object3D(),
      options: {},
    }) as {
      atlasLevel: AtlasLevel;
      updateAtlasLevel(): void;
      updateStellarObjects(): void;
    };

    for (const [distanceMpc, expectedLevel] of [
      [11, "galaxy-cluster"],
      [7, "local-volume"],
      [11, "galaxy-cluster"],
    ] as const) {
      cameraPosition.z = distanceMpc * 1_000_000 * PARSEC_DISPLAY_UNITS;
      lab.updateAtlasLevel();
      lab.updateStellarObjects();
      expect(lab.atlasLevel).toBe(expectedLevel);
      expect(sun.label.visible).toBe(false);
      expect(sun.pickProxy.visible).toBe(false);
    }
  });
});
