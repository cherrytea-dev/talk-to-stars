import {
  AdditiveBlending,
  BackSide,
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Texture,
} from "three/webgpu";
import { instancedBufferAttribute, mul, uniform } from "three/tsl";

import {
  buildCrabNebulaModel,
  CRAB_FIELD_PARSECS,
  CRAB_NEBULA,
  CRAB_SITELLE,
  decodeCrabGasSamples,
  getNebulaLod,
  getCrabExpansionCentre,
} from "../../features/cosmos/crabNebula";
import { createCrabEvolutionMedium } from "../../features/cosmos/crabEvolutionMedium";
import { CRAB_IMAGE_REGISTRATION } from "../../features/cosmos/crabImageRegistration";
import {
  CRAB_END_MS,
  buildCrabCollapseProfile,
  evolveCrabParcels,
  getCrabEvolutionFrame,
  getCrabExpansionTransform,
} from "../../features/cosmos/crabNebulaEvolution";
import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
} from "../../features/stellar/coordinates";
import { createGalaxyParticleLayer } from "./galaxyParticleLayer";
import { createGalaxyVolume, createGalaxyVolumeTexture } from "./galaxyVolume";

export function getCrabNebulaOrientation() {
  const outward = icrsDistanceToDisplayPosition(
    CRAB_NEBULA.raDegrees,
    CRAB_NEBULA.decDegrees,
    1,
  ).normalize();
  const north = icrsDistanceToDisplayPosition(
    CRAB_NEBULA.raDegrees,
    CRAB_NEBULA.decDegrees + 0.01,
    1,
  )
    .normalize()
    .addScaledVector(outward, -Math.cos((0.01 * Math.PI) / 180))
    .normalize();
  const towardEarth = outward.negate();
  const right = north.clone().cross(towardEarth).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, north, towardEarth));
}

/** Loaded on approach, one observed plate plus a disclosed image-derived medium. */
export function createCrabNebulaVisual(options: { offline?: boolean } = {}) {
  const root = new Group();
  root.quaternion.copy(getCrabNebulaOrientation());
  root.visible = false;
  root.userData.provenance = "SITELLE-kinematic-reconstruction-Hubble-projected-colours";
  root.userData.loadState = "loading";
  let disposed = false;
  let optical: ReturnType<typeof createOpticalMedium> | undefined;
  let lastPixels = 0;
  let lastAlignment = 1;
  let lastViewportHeight = 900;
  let lastEvolutionTime: number | undefined;
  const plateMaterial = new MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const plate = new Mesh(new PlaneGeometry(1, 1), plateMaterial);
  plate.position.set(
    CRAB_IMAGE_REGISTRATION.offsetField[0],
    CRAB_IMAGE_REGISTRATION.offsetField[1],
    0,
  );
  plate.scale.set(CRAB_IMAGE_REGISTRATION.scale, CRAB_IMAGE_REGISTRATION.scale, 1);
  plate.renderOrder = 2;
  root.add(plate);
  let imageTexture: Texture | undefined;
  const ready = Promise.all([
    new TextureLoader().loadAsync(CRAB_NEBULA.imageUrl).then((texture) => {
      imageTexture = texture;
      if (disposed) texture.dispose();
      return texture;
    }),
    fetch(CRAB_SITELLE.dataUrl).then(async (response) => {
      if (!response.ok) throw new Error("Crab gas data unavailable");
      return decodeCrabGasSamples(await response.arrayBuffer());
    }),
  ])
    .then(([texture, gas]) => {
      if (disposed) return;
      texture.colorSpace = SRGBColorSpace;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 384;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Nebula image sampling unavailable");
      context.drawImage(texture.image, 0, 0, canvas.width, canvas.height);
      optical = createOpticalMedium(context.getImageData(0, 0, canvas.width, canvas.height), gas);
      root.add(optical.root);
      plateMaterial.map = texture;
      plateMaterial.needsUpdate = true;
      root.userData.loadState = "ready";
      update(lastPixels, lastAlignment, lastEvolutionTime, lastViewportHeight);
    })
    .catch(() => {
      if (!disposed) root.userData.loadState = "error";
    });

  function update(pixels: number, alignment: number, evolutionTime?: number, viewportHeight = 900) {
    lastPixels = pixels;
    lastAlignment = alignment;
    lastViewportHeight = viewportHeight;
    lastEvolutionTime = evolutionTime;
    const transform = getCrabExpansionTransform(evolutionTime ?? CRAB_END_MS);
    // Evolution always uses the gas volume; the photograph belongs to 1999–2000.
    const lod = getNebulaLod(
      pixels * transform.scale,
      evolutionTime === undefined ? alignment : -1,
      viewportHeight,
    );
    plateMaterial.opacity = lod.imageOpacity;
    plate.visible = lod.imageOpacity > 0.001;
    if (optical) {
      optical.root.scale.setScalar(Math.max(0.00001, transform.scale));
      optical.root.position.fromArray(transform.offset);
      optical.root.visible = transform.scale > 0;
      optical.update(lod.volumeOpacity, lod.filamentOpacity, evolutionTime, options.offline);
    }
  }

  return {
    root,
    ready,
    update,
    dispose() {
      disposed = true;
      root.removeFromParent();
      imageTexture?.dispose();
      plate.geometry.dispose();
      plateMaterial.dispose();
      optical?.dispose();
    },
  };
}

function createOpticalMedium(image: ImageData, gas: ReturnType<typeof decodeCrabGasSamples>) {
  const model = buildCrabNebulaModel(image, gas);
  const emission = createGalaxyVolumeTexture(
    model.emissive,
    model.resolution,
    model.resolution,
    model.resolution,
  );
  const empty = createGalaxyVolumeTexture(new Uint8Array(4), 1, 1, 1);
  const volume = createGalaxyVolume(emission, empty, {
    diameter: 1,
    depthRatio: CRAB_NEBULA.depthRatio,
    steps: 64,
    emissionGain: 2.6,
    dustGlow: 0,
    extinction: 0,
    exposure: "exponential",
    premultipliedAlpha: true,
    textureAxes: "xyz",
    side: BackSide,
    jitter: true,
  });
  volume.renderOrder = 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.4, "rgba(255,255,255,0.5)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 32, 32);
  const parcelTexture = new CanvasTexture(canvas);
  // Point size attenuation uses world units independently of the parent scale.
  const parcels = createGalaxyParticleLayer(
    {
      ...model,
      sizes: model.sizes.map((size) => size * CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS),
    },
    {
      texture: parcelTexture,
      opacity: 0,
      sizeAttenuation: true,
      renderOrder: 3,
    },
  );
  const collapse = buildCrabCollapseProfile(model.positions);
  const moving = new Float32Array(model.positions);
  const movingAttribute = new InstancedBufferAttribute(moving, 3).setUsage(DynamicDrawUsage);
  parcels.material.positionNode = instancedBufferAttribute(movingAttribute, "vec3");
  const sizeFactor = uniform(1);
  parcels.material.sizeNode = mul(
    instancedBufferAttribute(
      new InstancedBufferAttribute(
        model.sizes.map((size) => size * CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS),
        1,
      ),
      "float",
    ),
    sizeFactor,
  );

  const medium = createCrabEvolutionMedium();
  const dynamicEmission = createGalaxyVolumeTexture(
    medium.rgba,
    medium.resolution,
    medium.resolution,
    medium.resolution,
  );
  const dynamicVolume = createGalaxyVolume(dynamicEmission, empty, {
    diameter: 1,
    depthRatio: 1,
    steps: 64,
    emissionGain: 2.6,
    dustGlow: 0,
    extinction: 0,
    exposure: "exponential",
    premultipliedAlpha: true,
    textureAxes: "xyz",
    side: BackSide,
    jitter: true,
  });
  dynamicVolume.renderOrder = 2;
  const flashTexture = createFlashTexture();
  // The flash follows the expansion origin, independently of the photo centre.
  const expansionCentre = new Vector3().fromArray(getCrabExpansionCentre());
  const flashSize = uniform(1);
  const haloSize = uniform(1);
  const flash = createGalaxyParticleLayer(
    {
      positions: new Float32Array(expansionCentre.toArray()),
      colors: new Float32Array([24, 23, 21]),
    },
    {
      texture: parcelTexture,
      opacity: 0,
      sizeAttenuation: true,
      renderOrder: 4,
    },
  );
  flash.material.sizeNode = flashSize;
  const halo = createGalaxyParticleLayer(
    {
      positions: new Float32Array(expansionCentre.toArray()),
      colors: new Float32Array([3, 3.6, 5]),
    },
    {
      texture: flashTexture,
      opacity: 0,
      sizeAttenuation: true,
      renderOrder: 4,
    },
  );
  halo.material.sizeNode = haloSize;
  const root = new Group();
  root.add(volume, dynamicVolume, parcels.sprites, halo.sprites, flash.sprites);
  root.userData.sampleCount = model.sizes.length;
  let lastTime: number | undefined;
  let mediumTime: number | undefined;
  let mediumWallTime = -Infinity;
  return {
    root,
    update(volumeOpacity: number, filamentOpacity: number, timeMs?: number, offline = false) {
      const frame = getCrabEvolutionFrame(timeMs ?? CRAB_END_MS);
      const evolving = timeMs !== undefined && frame.progress < 1;
      if (lastTime !== timeMs) {
        evolveCrabParcels(model.positions, collapse, frame, moving);
        movingAttribute.needsUpdate = true;
        lastTime = timeMs;
      }
      const referenceBlend = evolving ? Math.max(0, Math.min(1, (frame.progress - 0.9) / 0.1)) : 1;
      volume.visible = referenceBlend > 0;
      dynamicVolume.visible = evolving;
      (volume.userData.setOpacity as (n: number) => void)(
        volumeOpacity * referenceBlend * frame.gasOpacity,
      );
      (dynamicVolume.userData.setOpacity as (n: number) => void)(
        volumeOpacity * (1 - referenceBlend) * frame.gasOpacity,
      );
      // Interactive playback limits rebuilds to 10 Hz. Offline seeks must never reuse another epoch.
      if (
        evolving &&
        frame.timeMs !== mediumTime &&
        (offline || performance.now() - mediumWallTime >= 100)
      ) {
        medium.update(moving, model.colors, frame);
        dynamicEmission.needsUpdate = true;
        mediumTime = frame.timeMs;
        mediumWallTime = performance.now();
      }
      // The light kernel only expands; it never overshoots its reference width.
      sizeFactor.value = frame.scale;
      parcels.material.opacity =
        (evolving ? Math.max(0.3, filamentOpacity) : filamentOpacity) * 0.38 * frame.gasOpacity;
      parcels.sprites.visible = parcels.material.opacity > 0.001;
      flash.material.opacity = timeMs === undefined ? 0 : frame.flash;
      flash.sprites.visible = flash.material.opacity > 0.00001;
      halo.material.opacity = flash.material.opacity * 0.7;
      halo.sprites.visible = flash.sprites.visible;
      const fieldSize = CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS;
      flashSize.value = fieldSize * frame.flashCoreSize;
      haloSize.value = fieldSize * frame.flashHaloSize;
    },
    dispose() {
      emission.dispose();
      dynamicEmission.dispose();
      empty.dispose();
      for (const mesh of [volume, dynamicVolume]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      parcelTexture.dispose();
      flashTexture.dispose();
      parcels.material.dispose();
      flash.material.dispose();
      halo.material.dispose();
    },
  };
}

export function getNebulaEarthAlignment(offsetFromCentre: Vector3) {
  const towardEarth = icrsDistanceToDisplayPosition(
    CRAB_NEBULA.raDegrees,
    CRAB_NEBULA.decDegrees,
    1,
  )
    .normalize()
    .negate();
  return offsetFromCentre.clone().normalize().dot(towardEarth);
}

export function createFlashTexture() {
  // Optical glare has a steep core and a long faint tail, rather than a luminous disk.
  const flashCanvas = document.createElement("canvas");
  flashCanvas.width = flashCanvas.height = 128;
  const flashContext = flashCanvas.getContext("2d")!;
  const glare = flashContext.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [radius, alpha] of [
    [0, 1],
    [0.04, 0.9],
    [0.1, 0.4],
    [0.2, 0.08],
    [0.4, 0.012],
    [0.7, 0.001],
    [1, 0],
  ])
    glare.addColorStop(radius, `rgba(255,255,255,${alpha})`);
  flashContext.fillStyle = glare;
  flashContext.fillRect(0, 0, 128, 128);
  // Faint diffraction streaks belong to optical glare, not to the gas geometry.
  flashContext.globalCompositeOperation = "lighter";
  for (let ray = 0; ray < 8; ray++) {
    const angle = (ray * Math.PI) / 4;
    const x = 64 + Math.cos(angle) * 58,
      y = 64 + Math.sin(angle) * 58;
    const streak = flashContext.createLinearGradient(64, 64, x, y);
    streak.addColorStop(0, "rgba(255,255,255,0.22)");
    streak.addColorStop(0.2, "rgba(255,255,255,0.07)");
    streak.addColorStop(1, "rgba(255,255,255,0)");
    flashContext.strokeStyle = streak;
    flashContext.lineWidth = ray % 2 ? 0.5 : 1;
    flashContext.beginPath();
    flashContext.moveTo(64, 64);
    flashContext.lineTo(x, y);
    flashContext.stroke();
  }
  return new CanvasTexture(flashCanvas);
}
