import { describe, expect, it } from "vitest";

import { LOCAL_VOLUME_GALAXIES } from "./localVolumeRuntimeCatalog";
import {
  getLocalVolumeSpatialBudget,
  rankLocalVolumeBySkyCoverage,
  shouldShowLocalVolumeLabel,
} from "./localVolumeSpatialLod";

describe("Local Volume spatial LOD", () => {
  it("assigns every runtime galaxy one stable progressive rank", () => {
    const ranks = rankLocalVolumeBySkyCoverage(LOCAL_VOLUME_GALAXIES);
    expect(ranks.size).toBe(LOCAL_VOLUME_GALAXIES.length);
    expect(new Set(ranks.values()).size).toBe(LOCAL_VOLUME_GALAXIES.length);
    expect(Math.min(...ranks.values())).toBe(0);
    expect(Math.max(...ranks.values())).toBe(LOCAL_VOLUME_GALAXIES.length - 1);
  });

  it("keeps the observed plates in the earliest LOD", () => {
    const ranks = rankLocalVolumeBySkyCoverage(LOCAL_VOLUME_GALAXIES);
    const observedRanks = LOCAL_VOLUME_GALAXIES.filter(
      (galaxy) => galaxy.representation === "observed-cutout",
    ).map((galaxy) => ranks.get(galaxy.id) ?? Number.POSITIVE_INFINITY);
    expect(Math.max(...observedRanks)).toBeLessThan(64);
  });

  it("expands the draw budget continuously toward the full census", () => {
    expect(getLocalVolumeSpatialBudget(0.05)).toBe(64);
    expect(getLocalVolumeSpatialBudget(0.3)).toBe(160);
    expect(getLocalVolumeSpatialBudget(0.7)).toBe(320);
    expect(getLocalVolumeSpatialBudget(1)).toBe(Number.POSITIVE_INFINITY);
    expect(shouldShowLocalVolumeLabel(31, false)).toBe(true);
    expect(shouldShowLocalVolumeLabel(32, false)).toBe(false);
    expect(shouldShowLocalVolumeLabel(500, true)).toBe(true);
  });
});
