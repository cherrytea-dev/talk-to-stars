import { describe, expect, it } from "vitest";
import { MeshStandardMaterial, Texture } from "three/webgpu";

import { applySurfaceLighting } from "./surfaceLighting";

describe("applySurfaceLighting", () => {
  it("shows the complete texture without directional shading when shadows are disabled", () => {
    const texture = new Texture();
    const material = new MeshStandardMaterial({ color: "#ffffff", map: texture });

    applySurfaceLighting(material, {
      color: "#9ab7d0",
      texture,
      shadowsVisible: false,
    });

    expect(material.map).toBe(texture);
    expect(material.color.getHex()).toBe(0x000000);
    expect(material.emissive.getHex()).toBe(0x9ab7d0);
    expect(material.emissiveMap).toBe(texture);
  });

  it("restores directional lighting without changing the surface texture", () => {
    const texture = new Texture();
    const material = new MeshStandardMaterial({ color: "#ffffff", map: texture });
    applySurfaceLighting(material, {
      color: "#9ab7d0",
      texture,
      shadowsVisible: false,
    });

    applySurfaceLighting(material, {
      color: "#9ab7d0",
      texture,
      shadowsVisible: true,
    });

    expect(material.map).toBe(texture);
    expect(material.color.getHex()).toBe(0x9ab7d0);
    expect(material.emissive.getHex()).toBe(0x000000);
    expect(material.emissiveMap).toBeNull();
  });
});
