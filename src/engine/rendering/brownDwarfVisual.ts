import {
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
} from "three/webgpu";
import { normalView, uniform } from "three/tsl";
import {
  brownDwarfDisplayHeat,
  brownDwarfSurfaceKind,
} from "../../features/stellar/brownDwarfVisualPolicy";
import { createBrownDwarfSurfaceNodes } from "./brownDwarfSurface";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import {
  createStellarSystemGlowSprite,
  setStellarSystemGlow,
  type ResolvedStarVisual,
} from "./resolvedStarVisual";
import { shouldResolvedStarUseTransparentPass } from "../../features/stellar/stellarVisualPolicy";

export type BrownDwarfVisual = Omit<ResolvedStarVisual, "spicules"> & {
  updateBrownDwarf(rendererSeconds: number): void;
};

/** Approved banded atmosphere model; normalized inspection light is not measured emission. */
export function createBrownDwarfVisual(
  radius: number,
  surface: Texture,
  temperatureKelvin?: number,
): BrownDwarfVisual {
  const temperature = temperatureKelvin ?? 0;
  const heat = brownDwarfDisplayHeat(temperature);
  const nodes = createBrownDwarfSurfaceNodes(surface, {
    temperatureKelvin: temperature,
    kind: brownDwarfSurfaceKind(temperature),
  });
  // A camera-facing inspection grade keeps cold objects readable, without a solar limb/corona.
  const limb = normalView.z.clamp(0, 1).pow(0.4).mul(0.58).add(0.42);
  const shaded = nodes.colorNode.mul(limb).add(nodes.emissiveNode);
  const opacity = uniform(0);
  const opaque = applyLocalObjectPrecision(new MeshBasicNodeMaterial({ toneMapped: false }));
  const fade = applyLocalObjectPrecision(
    new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
  );
  opaque.colorNode = shaded;
  fade.colorNode = shaded;
  fade.opacityNode = opacity;
  const photosphere = new Mesh(new SphereGeometry(radius, 64, 40), fade);
  photosphere.userData.visualModel = "brown-dwarf-banded-scarlet";
  // Empty compatibility sprite, never a physical corona. No spicule geometry is allocated.
  const corona = new Sprite(
    new SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  corona.scale.setScalar(0);
  const distantGlow = createStellarSystemGlowSprite("#863c28", 0);
  distantGlow.visible = false;
  return {
    photosphere,
    photosphereMaterials: { fade, opaque },
    corona,
    distantGlow,
    // Generic star retints/surface resets must not replace the approved brown-dwarf palette.
    setTint() {},
    setSurface() {},
    setEffects() {},
    setOpacity(value) {
      const alpha = Math.min(1, Math.max(0, value));
      opacity.value = alpha;
      photosphere.material = shouldResolvedStarUseTransparentPass(alpha) ? fade : opaque;
      corona.material.opacity = 0;
    },
    setDistantGlow(value, size, depth, near) {
      setStellarSystemGlow(distantGlow, value * heat * 0.1, size, depth, near);
    },
    updateBrownDwarf(seconds) {
      nodes.setMotionTime(seconds);
    },
    disposeDetachedPhotosphereMaterial() {
      (photosphere.material === opaque ? fade : opaque).dispose();
    },
  };
}
