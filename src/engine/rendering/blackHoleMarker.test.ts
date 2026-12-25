import { describe, expect, it } from "vitest";
import { getBlackHoleMarkerLayout, sampleBlackHoleMarker } from "./blackHoleMarker";
import { worldSizeForScreenPixels } from "../../features/stellar/stellarLod";
import {
  BLACK_HOLES_BY_ID,
  isBlackHoleMarkerVisible,
} from "../../features/cosmos/blackHoleCatalog";
import type { AtlasLevel } from "../../features/atlas/atlasLevels";

describe("compact black-hole atlas markers", () => {
  it("keeps a small glyph and an independent 26px hit target across camera depths", () => {
    for (const depth of [1e6, 1e9, 1e12]) {
      const pixel = worldSizeForScreenPixels(depth, 95, 900, 1);
      const normal = getBlackHoleMarkerLayout(depth, 1e-5, 95, 900, 0, false);
      const hovered = getBlackHoleMarkerLayout(depth, 1e-5, 95, 900, 0, true);
      expect(normal.diameter / pixel).toBeCloseTo(8);
      expect(hovered.diameter / pixel).toBeCloseTo(10);
      expect((normal.pickRadius * 2) / pixel).toBeCloseTo(26);
      expect(normal.pickRadius).toBe(hovered.pickRadius);
    }
  });

  it("keeps the resolved cursor outside the physical flow", () => {
    const resolved = getBlackHoleMarkerLayout(30, 1, 95, 900, 1, true);
    expect(resolved.markerRadius * 1.25 * 0.87).toBeGreaterThan(10);
    expect(resolved.pickRadius).toBeGreaterThan(0);
  });

  it("has a dark core and an open asymmetric rim without a broad halo in both activity states", () => {
    for (const active of [true, false]) {
      const core = sampleBlackHoleMarker(0, 0, active);
      expect(core.slice(0, 3)).toEqual([0, 0, 0]);
      expect(core[3]).toBeGreaterThan(220);
      const bright = sampleBlackHoleMarker(0.73 * Math.cos(-0.65), 0.73 * Math.sin(-0.65), active);
      const dark = sampleBlackHoleMarker(-0.73 * Math.cos(-0.65), -0.73 * Math.sin(-0.65), active);
      expect(bright[3]).toBeGreaterThan(140);
      expect(dark[3]).toBe(0);
      expect(sampleBlackHoleMarker(1, 1, active)[3]).toBeLessThan(0.01);
    }
    expect(sampleBlackHoleMarker(0.6, -0.4, true)[0]).toBeGreaterThan(
      sampleBlackHoleMarker(0.6, -0.4, false)[0],
    );
  });
});

describe("black-hole overview hierarchy", () => {
  const central = BLACK_HOLES_BY_ID.get("m31-star")!;
  const stellar = BLACK_HOLES_BY_ID.get("m33-x-7")!;
  const state = {
    level: "local-group" as AtlasLevel,
    galaxyId: "milky-way",
    systemId: "sun",
    selectedId: "andromeda-galaxy",
    hostDiameterPixels: 300,
  };

  it("shows the selected host's central target first and reveals stellar targets on request", () => {
    expect(isBlackHoleMarkerVisible(central, state)).toBe(true);
    const selectedHost = { ...state, selectedId: stellar.blackHole!.hostGalaxyId };
    expect(isBlackHoleMarkerVisible(stellar, selectedHost)).toBe(false);
    expect(isBlackHoleMarkerVisible(stellar, { ...selectedHost, catalogueVisible: true })).toBe(
      true,
    );
    expect(
      isBlackHoleMarkerVisible(stellar, {
        ...selectedHost,
        catalogueVisible: true,
        hostDiameterPixels: 3,
      }),
    ).toBe(false);
    expect(
      isBlackHoleMarkerVisible(stellar, {
        ...selectedHost,
        galaxyId: stellar.blackHole!.hostGalaxyId,
        level: "galactic",
      }),
    ).toBe(true);
  });

  it("keeps selected targets navigable but prevents local system identity from leaking into distant levels", () => {
    for (const level of [
      "galaxy-cluster",
      "supercluster-basin",
      "nearby-cosmic-web",
      "cosmological-survey",
      "observable-universe",
    ] as const) {
      const distant = { ...state, level, systemId: `${central.id}-system`, catalogueVisible: true };
      expect(isBlackHoleMarkerVisible(central, distant)).toBe(false);
      expect(isBlackHoleMarkerVisible(central, { ...distant, selectedId: central.id })).toBe(true);
    }
    expect(
      isBlackHoleMarkerVisible(central, {
        ...state,
        level: "solar",
        systemId: `${central.id}-system`,
        selectedId: "sun",
      }),
    ).toBe(true);
  });
});
