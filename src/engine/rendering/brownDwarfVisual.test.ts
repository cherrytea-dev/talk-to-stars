import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Texture } from "three/webgpu";
import { createBrownDwarfVisual } from "./brownDwarfVisual";

describe("approved brown dwarf renderer", () => {
  beforeEach(() =>
    vi.stubGlobal("document", {
      createElement: () => ({ width: 0, height: 0, getContext: () => null }),
    }),
  );
  afterEach(() => vi.unstubAllGlobals());

  it("retains its own surface through generic star resets and preserves opaque LOD handoff", () => {
    const source = new Texture();
    const visual = createBrownDwarfVisual(0.07, source, 1600);
    expect(visual.photosphere.userData.visualModel).toBe("brown-dwarf-banded-scarlet");
    expect(visual.photosphere.geometry.parameters.radius).toBe(0.07);
    expect(visual.photosphere.children).toHaveLength(0);
    const model = visual.photosphereMaterials.opaque.colorNode;
    visual.setSurface(new Texture());
    visual.setTint("#ffffff");
    visual.setEffects({ spiculeOpacity: 1, coronaOpacity: 1 });
    expect(visual.photosphereMaterials.opaque.colorNode).toBe(model);
    visual.setOpacity(1);
    expect(visual.photosphere.material).toBe(visual.photosphereMaterials.opaque);
    visual.setOpacity(0.4);
    expect(visual.photosphere.material).toBe(visual.photosphereMaterials.fade);
    expect(visual.corona.material.opacity).toBe(0);
    visual.updateBrownDwarf(100);
    expect(source.offset.toArray()).toEqual([0, 0]);
    visual.disposeDetachedPhotosphereMaterial();
  });
  it("suppresses cold and unknown-temperature glow even at full display opacity", () => {
    for (const temperature of [250, undefined]) {
      const visual = createBrownDwarfVisual(0.07, new Texture(), temperature);
      visual.setOpacity(1);
      visual.setDistantGlow(1, 2, 10, 0.1);
      expect(visual.distantGlow.visible).toBe(false);
      expect(visual.corona.material.opacity).toBe(0);
    }
  });
});
