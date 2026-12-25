import { describe, expect, it } from "vitest";

import { getGaiaSkyApproachLod } from "./gaiaSkyApproachLod";

describe("Gaia Sky approach LOD", () => {
  it("preserves the distant external view", () => {
    expect(getGaiaSkyApproachLod(1.3)).toEqual({
      volumeOpacityScale: 1,
      highVolumeRequested: false,
      highVolumeWeight: 0,
      hazeOpacityScale: 1,
      billboardOpacityScale: 1,
      starBillboardScale: 1,
      hiiBillboardScale: 1,
      nearStructureOpacityScale: 0,
      bulgeOpacityScale: 1,
    });
  });

  it("fades additive structures before they fill the viewport on approach", () => {
    const framed = getGaiaSkyApproachLod(1.3);
    const outerApproach = getGaiaSkyApproachLod(1.1);
    const approaching = getGaiaSkyApproachLod(0.9);
    const innerApproach = getGaiaSkyApproachLod(0.75);

    expect(approaching.volumeOpacityScale).toBe(1);
    expect(approaching.hazeOpacityScale).toBeLessThan(framed.hazeOpacityScale * 0.5);
    expect(approaching.billboardOpacityScale).toBeLessThan(0.5);
    expect(approaching.starBillboardScale).toBeLessThan(0.5);
    expect(approaching.nearStructureOpacityScale).toBeGreaterThan(0.5);
    expect(innerApproach.hazeOpacityScale).toBeLessThan(approaching.hazeOpacityScale);
    expect(approaching.hazeOpacityScale).toBeLessThan(outerApproach.hazeOpacityScale);
  });

  it("switches to compact structure inside the Solar circle", () => {
    const lod = getGaiaSkyApproachLod(0.32);

    expect(lod.volumeOpacityScale).toBeCloseTo(0.45, 8);
    expect(lod.highVolumeRequested).toBe(true);
    expect(lod.highVolumeWeight).toBeGreaterThan(0.9);
    expect(lod.hazeOpacityScale).toBe(0);
    expect(lod.billboardOpacityScale).toBeCloseTo(0.035, 8);
    expect(lod.starBillboardScale).toBeCloseTo(0.025, 8);
    expect(lod.hiiBillboardScale).toBeCloseTo(0.015, 8);
    expect(lod.nearStructureOpacityScale).toBe(1);
    expect(lod.bulgeOpacityScale).toBeCloseTo(0.32, 8);
  });

  it("cross-fades continuously through intermediate distances", () => {
    const near = getGaiaSkyApproachLod(0.38);
    const middle = getGaiaSkyApproachLod(0.48);
    const far = getGaiaSkyApproachLod(0.58);

    expect(near.volumeOpacityScale).toBeLessThan(middle.volumeOpacityScale);
    expect(middle.volumeOpacityScale).toBeLessThan(far.volumeOpacityScale);
    expect(near.highVolumeWeight).toBeGreaterThan(middle.highVolumeWeight);
    expect(middle.highVolumeWeight).toBeGreaterThan(far.highVolumeWeight);
  });

  it("preloads high resolution before it becomes visible", () => {
    const preload = getGaiaSkyApproachLod(0.64);

    expect(preload.highVolumeRequested).toBe(true);
    expect(preload.highVolumeWeight).toBe(0);
  });
});
