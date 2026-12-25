import { FlightLab } from "./FlightLab";
import { EXOMOON_SYSTEMS } from "../../features/stellar/exomoonCatalog";
import * as catalog from "../../features/stellar/exoplanetAppearanceCatalog";
import { describe, expect, it, vi } from "vitest";
import {
  Color,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Texture,
  type TextureLoader,
} from "three/webgpu";
import {
  ExoplanetSurfaceTextureCache,
  applyExoplanetSurfaceMaterials,
  neutralizeExoplanetSurfacePixels,
  syncPlanetClouds,
} from "./exoplanetSurfaceAppearance";

describe("Atlas exoplanet surfaces", () => {
  it("applies Auto to every local host and satellite, including the emissive host, across mode changes", () => {
    for (const { host, moons } of EXOMOON_SYSTEMS) {
      const runtimes = [host, ...moons].map((definition) => ({
        definition,
        mesh: { visible: true },
        illustrativeSurface: null,
        opaqueMaterial: new MeshStandardNodeMaterial(),
        fadeMaterial: new MeshStandardNodeMaterial(),
      }));
      const texture = new Texture();
      const get = vi.fn(() => texture);
      const lab = Object.assign(Object.create(FlightLab.prototype), {
        exoplanetRuntimes: new Map(runtimes.map((runtime) => [runtime.definition.id, runtime])),
        exoplanetAppearanceCatalog: catalog,
        exoplanetSurfaceTextures: { get },
        localStellarSystemId: host.id,
        atlasLevel: "planetary",
        shadowsVisible: true,
      });
      for (const mode of ["overview", "true", "overview"]) {
        lab.scaleMode = mode;
        lab.syncExoplanetSurfaceTextures();
        const expected = mode === "overview" ? texture : null;
        for (const runtime of runtimes) {
          if (expected)
            expect(get).toHaveBeenCalledWith(
              catalog.getCataloguedExoplanetAppearance(runtime.definition).assetId,
            );
          for (const material of [runtime.opaqueMaterial, runtime.fadeMaterial]) {
            expect(material.map).toBe(expected);
            const scarlet = Boolean(
              expected &&
              catalog.getCataloguedExoplanetAppearance(runtime.definition).scarletKelvin,
            );
            expect(Boolean(material.emissiveNode)).toBe(scarlet);
            expect(Boolean(material.colorNode)).toBe(scarlet);
            expect(material.emissiveMap).toBe(runtime.definition === host ? expected : null);
          }
        }
      }
    }
  });

  it("clears the tinted Auto shader on original artwork and reuses nodes while filming", () => {
    const material = new MeshStandardNodeMaterial({ map: new Texture() });
    syncPlanetClouds(material, 2251, 0);
    const first = material.emissiveNode;
    expect(first).toBeTruthy();
    syncPlanetClouds(material, 2251, 5);
    expect(material.emissiveNode).toBe(first);
    syncPlanetClouds(material);
    expect(material.colorNode).toBeNull();
    expect(material.emissiveNode).toBeNull();
  });
  it("keeps the catalogue tint and same texture on both opaque and fading materials", () => {
    const materials = [
      new MeshStandardMaterial(),
      new MeshStandardMaterial({ transparent: true, opacity: 0.4 }),
    ];
    const texture = new Texture();
    applyExoplanetSurfaceMaterials(materials, { texture, color: "#78a9a0", shadowsVisible: true });
    for (const material of materials) {
      expect(material.map).toBe(texture);
      expect(material.color.getHex()).toBe(0x78a9a0);
      expect(material.emissiveMap).toBeNull();
    }
    expect(materials[1].opacity).toBe(0.4);
  });
  it("preserves the texture and tint when shadows are disabled, then removes all maps in Scientific", () => {
    const materials = [new MeshStandardMaterial(), new MeshStandardMaterial()];
    const texture = new Texture();
    applyExoplanetSurfaceMaterials(materials, { texture, color: "#78a9a0", shadowsVisible: false });
    for (const material of materials) {
      expect(material.map).toBe(texture);
      expect(material.emissiveMap).toBe(texture);
      expect(material.emissive.getHex()).toBe(0x78a9a0);
    }
    applyExoplanetSurfaceMaterials(materials, {
      texture: null,
      color: "#78a9a0",
      shadowsVisible: false,
    });
    for (const material of materials) {
      expect(material.map).toBeNull();
      expect(material.emissiveMap).toBeNull();
      expect(material.emissive.getHex()).toBe(0x78a9a0);
    }
  });
  it("restores the catalogue tint after the Simulated provenance overlay", () => {
    const material = new MeshStandardMaterial();
    const texture = new Texture();
    applyExoplanetSurfaceMaterials([material], {
      texture,
      color: new Color("#b38cff"),
      shadowsVisible: true,
    });
    applyExoplanetSurfaceMaterials([material], { texture, color: "#78a9a0", shadowsVisible: true });
    expect(material.color.getHex()).toBe(0x78a9a0);
    expect(material.map).toBe(texture);
  });
  it("neutralizes only RGB, retaining the approved Lab luminance treatment and alpha", () => {
    const pixels = new Uint8ClampedArray([255, 0, 0, 123, 0, 255, 0, 255]);
    neutralizeExoplanetSurfacePixels(pixels);
    expect([...pixels]).toEqual([54, 54, 54, 123, 182, 182, 182, 255]);
  });
});

function fixture() {
  const texture = new Texture<HTMLImageElement>();
  let onLoad: (texture: Texture<HTMLImageElement>) => void = () => {};
  let onError: (error: unknown) => void = () => {};
  const load = vi.fn<TextureLoader["load"]>((_url, ready, _progress, failed) => {
    onLoad = ready ?? (() => {});
    onError = failed ?? (() => {});
    return texture;
  });
  const changed = vi.fn();
  const converted = vi.fn();
  const cache = new ExoplanetSurfaceTextureCache(changed, { load }, converted);
  return {
    cache,
    load,
    changed,
    converted,
    texture,
    complete: () => onLoad(texture),
    fail: () => onError(new Error("offline")),
  };
}

describe("bounded lazy exoplanet texture cache", () => {
  it("does not start any request until an approved surface is needed", () => {
    const f = fixture();
    expect(f.load).not.toHaveBeenCalled();
    expect(f.cache.get("solar-system-scope-sun-2k")).toBeNull();
    expect(f.load).not.toHaveBeenCalled();
  });
  it("shares one pending request and only exposes a successfully converted image", () => {
    const f = fixture();
    expect(f.cache.get("sbs-lab-gaseous-05")).toBeNull();
    expect(f.cache.get("sbs-lab-gaseous-05")).toBeNull();
    expect(f.load).toHaveBeenCalledTimes(1);
    f.complete();
    expect(f.converted).toHaveBeenCalledWith(f.texture);
    expect(f.cache.get("sbs-lab-gaseous-05")).toBe(f.texture);
    expect(f.changed).toHaveBeenCalledTimes(1);
  });
  it("retains the plain fallback after an image failure instead of retrying every frame", () => {
    const f = fixture();
    f.cache.get("sbs-lab-gaseous-05");
    f.fail();
    expect(f.cache.get("sbs-lab-gaseous-05")).toBeNull();
    expect(f.load).toHaveBeenCalledTimes(1);
    expect(f.converted).not.toHaveBeenCalled();
  });
  it("ignores late completions and frees pending textures when the scene is disposed", () => {
    const f = fixture();
    const dispose = vi.spyOn(f.texture, "dispose");
    f.cache.get("sbs-lab-gaseous-05");
    f.cache.dispose();
    f.complete();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(f.changed).not.toHaveBeenCalled();
    expect(f.cache.get("sbs-lab-gaseous-05")).toBeNull();
  });
});
