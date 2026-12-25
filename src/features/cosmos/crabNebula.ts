import sitelleManifest from "./data/crabSitelle.snapshot.json";
import { PARSEC_LIGHT_YEARS } from "../stellar/coordinates";
import { getCrabPhotoUv } from "./crabImageRegistration";

/** Observed sky plane; depth and front/back assignments remain illustrative. */
export const CRAB_NEBULA = {
  id: "crab-nebula",
  imageUrl: "/assets/supernova-remnants/crab-hubble.jpg",
  sourceUrl: "https://esahubble.org/images/heic0515a/",
  licenseUrl: "https://esahubble.org/copyright/",
  credit:
    "NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble)",
  raDegrees: (5 + 34 / 60 + 32.53 / 3600) * 15,
  decDegrees: 22 + 54.87 / 3600,
  distanceParsecs: 2_000,
  fieldArcminutes: 6.41,
  diameterLightYears: 11,
  explosionYear: 1054,
  referenceImageEpoch: "1999–2000",
  depthRatio: 1,
} as const;

export const CRAB_FIELD_PARSECS =
  2 * CRAB_NEBULA.distanceParsecs * Math.tan((CRAB_NEBULA.fieldArcminutes * Math.PI) / 21_600);
export const CRAB_DIAMETER_PARSECS = CRAB_NEBULA.diameterLightYears / PARSEC_LIGHT_YEARS;

export interface NebulaImageSamples {
  width: number;
  height: number;
  /** Top-down sRGB image pixels, as supplied by Canvas ImageData. */
  data: Uint8ClampedArray;
}

export const CRAB_SITELLE = {
  ...sitelleManifest,
  dataUrl: "/assets/supernova-remnants/crab-sitelle.bin",
  licenseUrl: "/assets/supernova-remnants/SITELLE-LICENSE.txt",
} as const;

/** Published reconstruction origin expressed in the registered image field. */
export function getCrabExpansionCentre(): [number, number, number] {
  return [
    (((-(CRAB_SITELLE.sourceCentreRaDegrees - CRAB_NEBULA.raDegrees) * Math.PI) / 180) *
      Math.cos((CRAB_NEBULA.decDegrees * Math.PI) / 180) *
      CRAB_NEBULA.distanceParsecs) /
      CRAB_FIELD_PARSECS,
    ((((CRAB_SITELLE.sourceCentreDecDegrees - CRAB_NEBULA.decDegrees) * Math.PI) / 180) *
      CRAB_NEBULA.distanceParsecs) /
      CRAB_FIELD_PARSECS,
    0,
  ];
}

export function decodeCrabGasSamples(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (buffer.byteLength < 16 || String.fromCharCode(...bytes.subarray(0, 8)) !== "CRAB3D01")
    throw new Error("Invalid Crab gas data header");
  const count = view.getUint32(8, true);
  if (
    count !== CRAB_SITELLE.runtimeRows ||
    view.getUint32(12, true) !== 20 ||
    buffer.byteLength !== 16 + count * 20
  )
    throw new Error("Invalid Crab gas data length");
  const positions = new Float32Array(count * 3);
  const fluxes = new Float32Array(count);
  const sourceIndices = new Uint32Array(count);
  for (let index = 0; index < count; index++) {
    const offset = 16 + index * 20;
    for (let channel = 0; channel < 3; channel++)
      positions[index * 3 + channel] = view.getFloat32(offset + channel * 4, true);
    fluxes[index] = view.getFloat32(offset + 12, true);
    sourceIndices[index] = view.getUint32(offset + 16, true);
    if (
      !positions.subarray(index * 3, index * 3 + 3).every(Number.isFinite) ||
      !Number.isFinite(fluxes[index]) ||
      fluxes[index] <= 0 ||
      sourceIndices[index] >= CRAB_SITELLE.sourceRows
    )
      throw new Error("Invalid Crab gas record");
  }
  return { positions, fluxes, sourceIndices };
}

/** Published gas positions; the Doppler-to-depth interpretation is upstream. */
export function buildCrabNebulaModel(
  image: NebulaImageSamples,
  gas: ReturnType<typeof decodeCrabGasSamples>,
  resolution = 80,
) {
  if (
    !Number.isInteger(image.width) ||
    image.width < 2 ||
    !Number.isInteger(image.height) ||
    image.height < 2 ||
    image.data.length !== image.width * image.height * 4 ||
    !Number.isInteger(resolution) ||
    resolution < 8 ||
    resolution > 128
  )
    throw new RangeError("Invalid nebula image or volume resolution");
  const emissive = new Uint8Array(resolution ** 3 * 4);
  const medium = new Float32Array(resolution ** 3 * 4);
  const imagePixels = suppressCompactSources(image);
  const positions = new Float32Array(gas.positions.length);
  const colors = new Float32Array(gas.positions.length);
  const sizes = new Float32Array(gas.fluxes.length);
  const cos = Math.cos(CRAB_SITELLE.detectorRotationRadians);
  const sin = Math.sin(CRAB_SITELLE.detectorRotationRadians);
  const [centreX, centreY] = getCrabExpansionCentre();
  for (let index = 0; index < gas.fluxes.length; index++) {
    const sx = gas.positions[index * 3],
      sy = gas.positions[index * 3 + 1];
    const x = (cos * sx - sin * sy) / CRAB_FIELD_PARSECS + centreX;
    const y = (sin * sx + cos * sy) / CRAB_FIELD_PARSECS + centreY;
    const z = -gas.positions[index * 3 + 2] / CRAB_FIELD_PARSECS;
    positions.set([x, y, z], index * 3);
    const [u, v] = getCrabPhotoUv(x, y);
    const ix = Math.min(image.width - 1, Math.max(0, Math.round(u * (image.width - 1))));
    const iy = Math.min(image.height - 1, Math.max(0, Math.round(v * (image.height - 1))));
    const photoOffset = (iy * image.width + ix) * 4;
    const rgb = [0, 1, 2].map((channel) => srgbToLinear(imagePixels[photoOffset + channel] / 255));
    const peak = Math.max(0.03, ...rgb);
    const strength =
      0.12 +
      0.88 *
        Math.sqrt(
          Math.max(
            0,
            Math.min(
              1,
              (gas.fluxes[index] - CRAB_SITELLE.fluxLow) /
                (CRAB_SITELLE.fluxHigh - CRAB_SITELLE.fluxLow),
            ),
          ),
        );
    const floor = [0.35, 0.17, 0.08];
    for (let channel = 0; channel < 3; channel++)
      colors[index * 3 + channel] = Math.max(rgb[channel] / peak, floor[channel]) * strength;
    sizes[index] = (0.011 / CRAB_FIELD_PARSECS) * (0.8 + 0.6 * strength);

    // A coarse medium integrates the same gas samples. Trilinear deposition
    // avoids voxel bands; it adds no analytic shell, random depth or filaments.
    const gx = (x + 0.5) * resolution - 0.5,
      gy = (y + 0.5) * resolution - 0.5,
      gz = (z + 0.5) * resolution - 0.5;
    const bx = Math.floor(gx),
      by = Math.floor(gy),
      bz = Math.floor(gz);
    for (let dz = 0; dz < 2; dz++)
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const vx = bx + dx,
            vy = by + dy,
            vz = bz + dz;
          if (
            vx < 0 ||
            vy < 0 ||
            vz < 0 ||
            vx >= resolution ||
            vy >= resolution ||
            vz >= resolution
          )
            continue;
          const weight =
            (dx ? gx - bx : 1 - gx + bx) *
            (dy ? gy - by : 1 - gy + by) *
            (dz ? gz - bz : 1 - gz + bz);
          const offset = ((vz * resolution + vy) * resolution + vx) * 4;
          for (let channel = 0; channel < 3; channel++)
            medium[offset + channel] += colors[index * 3 + channel] * weight;
          medium[offset + 3] += weight;
        }
  }
  for (let offset = 0; offset < medium.length; offset += 4) {
    const weight = medium[offset + 3];
    if (weight === 0) continue;
    for (let channel = 0; channel < 3; channel++)
      emissive[offset + channel] = Math.round(Math.min(1, medium[offset + channel] / weight) * 255);
    emissive[offset + 3] = Math.round((1 - Math.exp(-weight * 0.3)) * 255);
  }
  return { resolution, emissive, positions, colors, sizes, sourceIndices: gas.sourceIndices };
}

function srgbToLinear(value: number) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Avoid lifting isolated foreground stars into fabricated remnant knots. */
function suppressCompactSources(image: NebulaImageSamples) {
  const pixels = image.data.slice();
  for (let y = 2; y < image.height - 2; y++) {
    for (let x = 2; x < image.width - 2; x++) {
      const offset = (y * image.width + x) * 4;
      const peak = Math.max(...image.data.subarray(offset, offset + 3));
      if (peak < 150) continue;
      const sum = [0, 0, 0];
      let ringMaximum = 0;
      for (const [dx, dy] of [
        [-2, -2],
        [0, -2],
        [2, -2],
        [-2, 0],
        [2, 0],
        [-2, 2],
        [0, 2],
        [2, 2],
      ]) {
        const neighbor = ((y + dy) * image.width + x + dx) * 4;
        for (let channel = 0; channel < 3; channel++) {
          sum[channel] += image.data[neighbor + channel] / 8;
          ringMaximum = Math.max(ringMaximum, image.data[neighbor + channel]);
        }
      }
      if (ringMaximum > peak * 0.45) continue;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const target = ((y + dy) * image.width + x + dx) * 4;
          for (let channel = 0; channel < 3; channel++) pixels[target + channel] = sum[channel];
        }
    }
  }
  return pixels;
}

export function getNebulaLod(
  projectedFieldPixels: number,
  earthViewAlignment: number,
  viewportHeight = 900,
) {
  const resolved = smoothstep(40, 200, projectedFieldPixels);
  const observedView = smoothstep(0.97, 0.9995, earthViewAlignment);
  // A sky image is valid only near the observing direction, never on the back side.
  // Hand off before approach: field fills 10–20% of the viewport height.
  // A screen fraction keeps the same viewing angle across resolutions and DPRs.
  const imageOpacity =
    (1 - smoothstep(0.1, 0.2, projectedFieldPixels / Math.max(1, viewportHeight))) * observedView;
  return {
    imageOpacity,
    volumeOpacity: 1 - imageOpacity,
    filamentOpacity: resolved * (1 - imageOpacity),
    requestVolume: projectedFieldPixels > 4,
  };
}

function smoothstep(low: number, high: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}
