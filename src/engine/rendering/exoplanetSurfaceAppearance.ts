import {
  MeshStandardNodeMaterial,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
  type MeshStandardMaterial,
  type ColorRepresentation,
  type Color,
} from "three/webgpu";
import { vec3 } from "three/tsl";
import { EXOPLANET_SURFACE_ASSETS } from "../../features/solar/assetManifest";
import { applySurfaceLighting } from "./surfaceLighting";

import { createBrownDwarfSurfaceNodes } from "./brownDwarfSurface";

export type PlanetMaterial = MeshStandardMaterial | MeshStandardNodeMaterial;

const clouds = new WeakMap<
  MeshStandardNodeMaterial,
  {
    texture: Texture;
    temperatureKelvin: number;
    nodes: ReturnType<typeof createBrownDwarfSurfaceNodes>;
  }
>();

/** Share the approved cloud treatment while keeping the neutral map and ordinary material fallback. */
export function syncPlanetClouds(
  material: PlanetMaterial,
  temperatureKelvin?: number,
  seconds = 0,
) {
  if (!(material instanceof MeshStandardNodeMaterial)) return;
  const previous = clouds.get(material);
  const texture = material.map;
  if (!texture || !temperatureKelvin) {
    if (previous) {
      material.colorNode = null;
      material.emissiveNode = null;
      material.needsUpdate = true;
      clouds.delete(material);
    }
    return;
  }
  if (previous?.texture === texture && previous.temperatureKelvin === temperatureKelvin) {
    previous.nodes.setMotionTime(seconds);
    return;
  }
  const nodes = createBrownDwarfSurfaceNodes(texture, { temperatureKelvin, kind: "scarlet" });
  nodes.setMotionTime(seconds);
  material.colorNode = vec3(0);
  material.emissiveNode = nodes.inspectionColor;
  material.needsUpdate = true;
  clouds.set(material, { texture, temperatureKelvin, nodes });
}

export function applyExoplanetSurfaceMaterials(
  materials: readonly PlanetMaterial[],
  options: {
    texture: Texture | null;
    color: ColorRepresentation | Color;
    shadowsVisible: boolean;
    scarletKelvin?: number;
    seconds?: number;
  },
) {
  for (const material of materials) {
    if (material.map !== options.texture) {
      material.map = options.texture;
      material.needsUpdate = true;
    }
    applySurfaceLighting(material, options);
    syncPlanetClouds(material, options.scarletKelvin, options.seconds);
  }
}

/** Seven shared neutral maps at most; pending/failed images leave the colour fallback visible. */
export class ExoplanetSurfaceTextureCache {
  private readonly records = new Map<
    string,
    { state: "pending" | "ready" | "failed"; texture?: Texture }
  >();
  private disposed = false;
  constructor(
    private readonly onChange: () => void,
    private readonly loader: Pick<TextureLoader, "load"> = new TextureLoader(),
    private readonly neutralize: (texture: Texture) => void = neutralizeExoplanetSurfaceTexture,
  ) {}

  get(assetId: string): Texture | null {
    if (this.disposed) return null;
    const asset = EXOPLANET_SURFACE_ASSETS.find((candidate) => candidate.id === assetId);
    if (!asset || !asset.allowedModes.includes("visual")) return null;
    const previous = this.records.get(assetId);
    if (previous) return previous.state === "ready" ? previous.texture! : null;
    const record: { state: "pending" | "ready" | "failed"; texture?: Texture } = {
      state: "pending",
    };
    this.records.set(assetId, record);
    record.texture = this.loader.load(
      asset.localUrl,
      (texture) => {
        if (this.disposed) return;
        record.texture = texture;
        try {
          this.neutralize(texture);
          texture.colorSpace = SRGBColorSpace;
          texture.needsUpdate = true;
          record.state = "ready";
        } catch {
          record.state = "failed";
          texture.dispose();
        }
        this.onChange();
      },
      undefined,
      () => {
        if (this.disposed) return;
        record.state = "failed";
        this.onChange();
      },
    );
    return record.state === "ready" ? record.texture : null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const record of this.records.values()) record.texture?.dispose();
    this.records.clear();
  }
}

/** Identical luminance treatment to the approved Visual Lab preview; alpha is preserved. */
export function neutralizeExoplanetSurfacePixels(pixels: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4) {
    const luminance = pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722;
    pixels[i] = luminance;
    pixels[i + 1] = luminance;
    pixels[i + 2] = luminance;
  }
}

function neutralizeExoplanetSurfaceTexture(texture: Texture) {
  const image = texture.image as HTMLImageElement;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Exoplanet surface conversion is unavailable");
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  neutralizeExoplanetSurfacePixels(pixels.data);
  context.putImageData(pixels, 0, 0);
  texture.image = canvas as unknown as HTMLImageElement;
}
