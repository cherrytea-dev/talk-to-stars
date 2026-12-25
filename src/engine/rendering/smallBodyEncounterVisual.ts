import {
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from "three/webgpu";

import type {
  SmallBodyAppearanceProfile,
  SmallBodyShapeArchetypeId,
} from "../../features/solar/smallBodyAppearance";

export interface SmallBodyEncounterVisual {
  mesh: Mesh<SphereGeometry, MeshStandardMaterial>;
  originalTexture: CanvasTexture;
  dispose: () => void;
}

interface Crater {
  direction: Vector3;
  cosineRadius: number;
  rimWidth: number;
  depth: number;
}

export function createSmallBodyEncounterVisual(
  profile: SmallBodyAppearanceProfile,
): SmallBodyEncounterVisual {
  const geometry = createSmallBodyGeometry(profile);
  const texture = createSmallBodyTexture(profile);
  const material = new MeshStandardMaterial({
    color: "#ffffff",
    map: texture,
    roughness: profile.material.roughness,
    metalness: 0.01,
    emissive: profile.material.baseColor,
    emissiveIntensity: 0.055,
  });
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.representation = "Illustrative procedural small-body encounter model";
  mesh.userData.appearanceVariant = profile.variantId;

  return {
    mesh,
    originalTexture: texture,
    dispose: () => {
      geometry.dispose();
      texture.dispose();
      material.dispose();
    },
  };
}

export function createSmallBodyGeometry(profile: SmallBodyAppearanceProfile) {
  const geometry = new SphereGeometry(1, 64, 40);
  const positions = geometry.attributes.position;
  const random = seededRandom(profile.shapeSeed);
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;
  const phaseC = random() * Math.PI * 2;
  const axisVariation = [0.9 + random() * 0.2, 0.9 + random() * 0.2, 0.9 + random() * 0.2];
  const craters = createCraters(random, profile.shape.craterDensity);
  const direction = new Vector3();

  for (let index = 0; index < positions.count; index += 1) {
    direction.set(positions.getX(index), positions.getY(index), positions.getZ(index)).normalize();
    const { x, y, z } = direction;
    const harmonic =
      Math.sin(x * 4.7 + phaseA) * Math.sin(y * 3.3 - phaseB) * 0.46 +
      Math.sin(z * 7.1 + phaseC) * 0.27 +
      Math.sin((x - y + z) * 9.2 - phaseA) * 0.16;
    let radialScale = 1 + harmonic * profile.shape.deformation;
    radialScale *= craterDisplacement(direction, craters);

    const shaped = applyShapeArchetype(profile.shape.id, direction, radialScale);
    positions.setXYZ(
      index,
      shaped.x * profile.shape.axes[0] * axisVariation[0],
      shaped.y * profile.shape.axes[1] * axisVariation[1],
      shaped.z * profile.shape.axes[2] * axisVariation[2],
    );
  }

  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function applyShapeArchetype(
  archetype: SmallBodyShapeArchetypeId,
  direction: Vector3,
  radialScale: number,
) {
  const shaped = direction.clone().multiplyScalar(radialScale);
  const x = direction.x;
  const latitude = Math.asin(direction.y);
  const longitude = Math.atan2(direction.z, direction.x);

  switch (archetype) {
    case "contact-binary": {
      const waist = 0.58 + Math.min(0.42, Math.abs(x) * 0.9);
      shaped.y *= waist;
      shaped.z *= waist;
      shaped.x += Math.sign(x || 1) * 0.12 * (1 - Math.abs(x));
      break;
    }
    case "pear-fragment": {
      const endScale = 0.73 + (x + 1) * 0.2;
      shaped.y *= endScale;
      shaped.z *= endScale;
      shaped.x += 0.09 * (1 - x * x);
      break;
    }
    case "diamond-rubble": {
      const faceting = 0.84 + 0.22 * (Math.abs(x) + Math.abs(direction.y) + Math.abs(direction.z));
      shaped.multiplyScalar(faceting);
      break;
    }
    case "tri-lobed": {
      shaped.multiplyScalar(1 + Math.cos(longitude * 3 + latitude) * 0.13);
      break;
    }
    case "equatorial-bulge": {
      const equator = Math.cos(latitude);
      shaped.x *= 0.88 + equator * 0.2;
      shaped.z *= 0.88 + equator * 0.2;
      break;
    }
    case "curved-bean": {
      shaped.y += 0.2 * (x * x - 0.32);
      shaped.z += 0.06 * x;
      break;
    }
    case "blocky-fragment": {
      shaped.set(
        Math.sign(shaped.x) * Math.pow(Math.abs(shaped.x), 0.62),
        Math.sign(shaped.y) * Math.pow(Math.abs(shaped.y), 0.62),
        Math.sign(shaped.z) * Math.pow(Math.abs(shaped.z), 0.62),
      );
      break;
    }
    case "tapered-wedge": {
      const taper = 0.64 + (x + 1) * 0.2;
      shaped.y *= taper;
      shaped.z *= 1.08 - (x + 1) * 0.15;
      break;
    }
    case "multi-lobed": {
      const lobes = Math.sin(longitude * 4 - latitude * 2) * 0.12;
      shaped.multiplyScalar(1 + lobes);
      break;
    }
    case "flattened-shard":
      shaped.z += Math.sin(longitude * 2) * 0.07;
      break;
    case "long-potato":
      shaped.y += Math.sin(x * Math.PI) * 0.06;
      break;
    case "rounded-rubble":
      break;
  }

  return shaped;
}

function createCraters(random: () => number, density: number) {
  const count = Math.round(3 + density * 7);
  const craters: Crater[] = [];
  for (let index = 0; index < count; index += 1) {
    const z = random() * 2 - 1;
    const azimuth = random() * Math.PI * 2;
    const radius = Math.sqrt(Math.max(0, 1 - z * z));
    const angularRadius = 0.08 + random() * 0.18;
    craters.push({
      direction: new Vector3(Math.cos(azimuth) * radius, z, Math.sin(azimuth) * radius),
      cosineRadius: Math.cos(angularRadius),
      rimWidth: 0.08 + random() * 0.08,
      depth: 0.018 + random() * 0.045,
    });
  }
  return craters;
}

function craterDisplacement(direction: Vector3, craters: readonly Crater[]) {
  let scale = 1;
  for (const crater of craters) {
    const dot = direction.dot(crater.direction);
    if (dot < crater.cosineRadius - crater.rimWidth) continue;
    const inside = (dot - crater.cosineRadius) / Math.max(1 - crater.cosineRadius, 1e-6);
    if (inside >= 0) {
      scale -= crater.depth * Math.sin(Math.min(1, inside) * Math.PI * 0.5);
    } else {
      const rim = 1 + inside / crater.rimWidth;
      scale += crater.depth * 0.28 * Math.max(0, rim);
    }
  }
  return scale;
}

function createSmallBodyTexture(profile: SmallBodyAppearanceProfile) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Small-body surface texture requires a 2D canvas context.");

  const image = context.createImageData(canvas.width, canvas.height);
  const base = parseHexColor(profile.material.baseColor);
  const detail = parseHexColor(profile.material.detailColor);
  const random = seededRandom(profile.surfaceSeed);
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const broad =
        Math.sin((x / canvas.width) * Math.PI * 8 + phaseA) * 0.12 +
        Math.sin((y / canvas.height) * Math.PI * 6 + phaseB) * 0.1;
      const grain = hashNoise(x, y, profile.surfaceSeed) * 0.26;
      const mix = Math.min(0.72, Math.max(0.08, 0.28 + broad + grain));
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.round(base[0] * (1 - mix) + detail[0] * mix);
      image.data[offset + 1] = Math.round(base[1] * (1 - mix) + detail[1] * mix);
      image.data[offset + 2] = Math.round(base[2] * (1 - mix) + detail[2] * mix);
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  context.globalAlpha = 0.22;
  context.strokeStyle = profile.material.detailColor;
  context.lineWidth = 1.5;
  const craterMarks = 8 + Math.floor(random() * 8);
  for (let index = 0; index < craterMarks; index += 1) {
    const radius = 2 + random() * 10;
    context.beginPath();
    context.ellipse(
      random() * canvas.width,
      random() * canvas.height,
      radius,
      radius * (0.45 + random() * 0.45),
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    context.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function hashNoise(x: number, y: number, seed: number) {
  let value = Math.imul(x + 1, 374_761_393) ^ Math.imul(y + 1, 668_265_263) ^ seed;
  value = Math.imul(value ^ (value >>> 13), 1_274_126_177);
  return ((value ^ (value >>> 16)) >>> 0) / 4_294_967_296 - 0.5;
}

function parseHexColor(value: string): readonly [number, number, number] {
  const numeric = Number.parseInt(value.replace("#", ""), 16);
  return [(numeric >> 16) & 255, (numeric >> 8) & 255, numeric & 255];
}
