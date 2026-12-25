import { Group, Mesh, MeshStandardMaterial, Texture } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { createResolvedStarVisual } from "../../engine/rendering/resolvedStarVisual";
import { addCatEars, MEOWSA_SURFACE_URL, setCatEarShadowsVisible } from "./meowsaVisuals";

describe("Meowsa family visuals", () => {
  it("keeps the legacy textured star with conical rays", () => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    try {
      expect(MEOWSA_SURFACE_URL).toBe("/assets/solar-system-scope-sun-2k.jpg");
      const star = createResolvedStarVisual({ surface: new Texture(), tint: "#ffc56e", radius: 1, seed: "meowsa" });
      expect(star.spicules.count).toBeGreaterThan(0);
      expect(star.spicules.visible).toBe(true);
      expect(star.photosphere.getObjectByName("Photosphere 2D limb")).toBeUndefined();
    } finally { vi.unstubAllGlobals(); }
  });

  it("switches both outer and inner ears with the planet's shadows", () => {
    const planet = new Group();
    const ears = addCatEars(planet, "planet");
    const materials: MeshStandardMaterial[] = [];
    ears.traverse((node) => {
      if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) materials.push(node.material);
    });
    expect(materials).toHaveLength(4);
    setCatEarShadowsVisible(planet, false);
    for (const material of materials) {
      expect(material.color.getHex()).toBe(0);
      expect(material.emissive.getHex()).not.toBe(0);
    }
    setCatEarShadowsVisible(planet, true);
    for (const material of materials) {
      expect(material.color.getHex()).not.toBe(0);
      expect(material.emissive.getHex()).toBe(0);
    }
  });
});
