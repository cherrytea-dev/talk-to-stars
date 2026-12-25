import { BackSide, CanvasTexture, Color, Group, MathUtils } from "three/webgpu";
import { materialColor } from "three/tsl";

import type { GalaxyObject } from "../../features/cosmos/localGroupCatalog";
import {
  getGalaxyReconstructionOrientation,
  type GalaxyReconstructionProfile,
} from "../../features/extragalactic/galaxyReconstruction";
import {
  generateGalaxyReconstructionData,
  type GalaxyReconstructionData,
} from "../../features/extragalactic/galaxyReconstructionData";
import { getGalaxyApproachLod, getGalaxyIntegratedLightOpacity } from "./galaxyApproachLod";
import { createGalaxyParticleLayer } from "./galaxyParticleLayer";
import { createGalaxyNearStructureLayer } from "./galaxyNearStructure";
import { createGalaxyVolume, createGalaxyVolumeTexture } from "./galaxyVolume";

/** Catalogue host adapter to the shared Gaia Sky/procedural galaxy renderer. */
export function createGalaxyReconstructionVisual(
  object: GalaxyObject,
  profile: GalaxyReconstructionProfile,
  data: GalaxyReconstructionData = generateGalaxyReconstructionData(profile),
) {
  const optical = createOpticalVisual(profile, data);
  const { volume } = optical;
  const texture = createLightParcelTexture();
  const channels = (profile.detailLevel === "high" ? [] : data.channels).map((channel, index) =>
    createGalaxyParticleLayer(channel, {
      texture,
      opacity: 0,
      sizeAttenuation: false,
      renderOrder: index + 3,
    }),
  );
  const nearChannels = data.channels.map((samples, index) =>
    createGalaxyNearStructureLayer(
      samples,
      texture,
      optical.occlusive,
      data.medium.depthRatio,
      index === 1,
      profile.detailLevel === "high" ? 24 : 8,
    ),
  );
  const root = new Group();
  root.add(
    volume,
    ...channels.map((channel) => channel.sprites),
    ...nearChannels.map((channel) => channel.mesh),
  );
  root.quaternion.copy(getGalaxyReconstructionOrientation(object, profile));
  const sampleCount = data.sampleCount;
  root.userData = {
    hostId: object.id,
    provenance: "Derived",
    representation: "statistical-emission-absorption",
    sampleCount,
    detailLevel: profile.detailLevel ?? "standard",
  };
  let provenanceApplied = false;
  const setVolumeTint = volume.userData.setTint as (color?: Color) => void;
  const setVolumeOpacity = volume.userData.setOpacity as (opacity: number) => void;
  return {
    root,
    sampleCount,
    updateAppearance: (
      opacity: number,
      distanceInDiameters: number,
      physicalPixels: number,
      provenanceColor?: Color,
    ) => {
      const lod = getGalaxyApproachLod(distanceInDiameters);
      const nearWeight = 1 - MathUtils.smoothstep(distanceInDiameters, 0.18, 0.5);
      // Integrated light describes an external view. Inside the optical extent
      // the local parcels own the scene; retain no luminous enclosing shell.
      const volumeOpacity =
        opacity * lod.volumeOpacityScale * getGalaxyIntegratedLightOpacity(distanceInDiameters);
      setVolumeOpacity(volumeOpacity);
      volume.visible = volumeOpacity > 0.001;
      setVolumeTint(provenanceColor);
      for (let index = 0; index < channels.length; index++) {
        const channel = channels[index];
        channel.material.opacity =
          opacity *
          profile.lightScale *
          (index === 0 ? 0.014 : 0.045) *
          lod.billboardOpacityScale *
          (1 - nearWeight);
        channel.material.size = Math.max(
          0.65,
          Math.min(index === 0 ? 3 : 6, physicalPixels * (index === 0 ? 0.009 : 0.018)),
        );
        channel.material.color.copy(provenanceColor ?? WHITE);
        if (Boolean(provenanceColor) !== provenanceApplied) {
          channel.material.colorNode = provenanceColor ? materialColor : channel.spectralColor;
          channel.material.needsUpdate = true;
        }
      }
      for (const channel of nearChannels) {
        channel.material.opacity = opacity * profile.lightScale * 0.72 * nearWeight;
        channel.mesh.visible = channel.material.opacity > 0.001;
        channel.material.color.copy(provenanceColor ?? WHITE);
        if (Boolean(provenanceColor) !== provenanceApplied) {
          channel.material.colorNode = provenanceColor ? materialColor : channel.spectralColor;
          channel.material.needsUpdate = true;
        }
      }
      provenanceApplied = Boolean(provenanceColor);
    },
    dispose: () => {
      root.removeFromParent();
      optical.dispose();
      texture.dispose();
      channels.forEach((channel) => channel.material.dispose());
      nearChannels.forEach((channel) => channel.dispose());
    },
  };
}

function createOpticalVisual(profile: GalaxyReconstructionProfile, data: GalaxyReconstructionData) {
  const { medium } = data;
  const emissive = createGalaxyVolumeTexture(
    medium.emissive,
    medium.width,
    medium.height,
    medium.depth,
  );
  const occlusive = createGalaxyVolumeTexture(
    medium.occlusive,
    medium.width,
    medium.height,
    medium.depth,
  );
  const volume = createGalaxyVolume(emissive, occlusive, {
    diameter: 1,
    depthRatio: medium.depthRatio,
    textureAxes: "xyz",
    steps: profile.detailLevel === "high" ? 104 : 56,
    emissionGain: 12 * profile.lightScale,
    dustGlow: 0,
    extinction: profile.detailLevel === "high" ? 24 : 8,
    occludeBackground: profile.detailLevel === "high",
    exposure: "exponential",
    // Emission is already integrated and opacity-weighted: additive blending
    // must not multiply it by density/opacity again during an LOD crossfade.
    premultipliedAlpha: true,
    side: BackSide,
  });
  volume.name = "galaxy-integrated-light";
  volume.frustumCulled = false;
  volume.renderOrder = 2;
  return {
    volume,
    occlusive,
    dispose: () => {
      volume.geometry.dispose();
      volume.material.dispose();
      emissive.dispose();
      occlusive.dispose();
    },
  };
}

export function disposeGalaxyReconstructionVisual(
  visual: ReturnType<typeof createGalaxyReconstructionVisual>,
) {
  visual.dispose();
}

const WHITE = new Color("#ffffff");

function createLightParcelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.25, "rgba(255,255,255,0.5)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 32, 32);
  }
  return new CanvasTexture(canvas);
}
