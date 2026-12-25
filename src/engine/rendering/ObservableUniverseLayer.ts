import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  Points,
  PointsMaterial,
  RGBAFormat,
  SRGBColorSpace,
  Texture,
  UnsignedByteType,
  Vector3,
} from "three/webgpu";

import {
  getParticleHorizonMpc,
  PLANCK_2018_LAST_SCATTERING_EVENT,
  redshiftToComovingDistanceMpc,
} from "../../features/cosmology/observableUniverseCoordinates";
import {
  decodePlanckCmbBinaryPack,
  type PlanckCmbBinaryPack,
} from "../../features/cosmology/planckCmbBinaryPack";
import {
  sampleCmbFalseColour,
  type CmbTemperatureField,
} from "../../features/cosmology/observableUniverseVisual";
import { buildObservableUniverseFlightVolume } from "../../features/cosmology/observableUniverseFlightVolume";
import {
  galacticCartesianParsecsToDisplay,
  PARSEC_DISPLAY_UNITS,
} from "../../features/stellar/coordinates";

const DEFAULT_ASSET_URL = "/assets/observable-universe/cmb-temperature.bin";
const OBSERVED_FLAG = 1;
const INPAINTED_FLAG = 2;
const CMB_BASE_OPACITY: Readonly<Record<CmbTemperatureField, number>> = Object.freeze({
  observed: 0.06,
  inpainted: 0.05,
});
const DEEP_TIME_OPACITIES = [0.18, 0.5, 0.72, 0.12] as const;
const BONUS_SURFACE_WIDTH = 512;
const BONUS_SURFACE_HEIGHT = 256;
const BONUS_SURFACE_BRIGHTNESS = 0.62;

export interface ObservableUniverseLayerUpdate {
  weight: number;
  originOffset: Vector3;
  temperatureField?: CmbTemperatureField;
  pointScale?: number;
}

export interface ObservableUniverseCmbBuffers {
  positions: Float32Array;
  colors: Float32Array;
  confidence: Uint8Array;
  pixelIndices: Uint32Array;
  sampleCount: number;
  radiusMpc: number;
  temperatureField: CmbTemperatureField;
}

export interface ObservableUniverseCmbSurfaceRaster {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  paintedSampleCount: number;
}

export type ObservableUniverseLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "ready";
      sourceSha256: string;
      sourceNside: number;
      runtimeNside: number;
      observedSampleCount: number;
      inpaintedSampleCount: number;
      deepTimeSampleCount: number;
      cmbRadiusMpc: number;
      particleHorizonRadiusMpc: number;
    }
  | { status: "failed"; message: string };

type PackLoader = () => Promise<PlanckCmbBinaryPack>;

export class ObservableUniverseLayer {
  readonly root = new Group();

  private readonly cmbRoot = new Group();
  private readonly deepTimeRoot = new Group();
  private readonly cmbPoints = new Map<
    CmbTemperatureField,
    Points<BufferGeometry, PointsMaterial>
  >();
  private readonly deepTimeMaterials: PointsMaterial[] = [];
  private loadState: ObservableUniverseLoadState = { status: "idle" };
  private loadPromise?: Promise<void>;
  private pack?: PlanckCmbBinaryPack;
  private readonly surfaceRasters = new Map<
    CmbTemperatureField,
    ObservableUniverseCmbSurfaceRaster
  >();
  private disposed = false;
  private temperatureField: CmbTemperatureField = "observed";

  constructor(private readonly loadPack: PackLoader = loadBundledPlanckCmbPack) {
    this.root.name = "observable-universe-l11";
    this.root.visible = false;
    this.cmbRoot.name = "cmb-last-scattering-shell";
    this.deepTimeRoot.name = "model-derived-deep-time-volume";
    this.root.add(this.deepTimeRoot, this.cmbRoot);
  }

  preload() {
    if (this.loadPromise) return this.loadPromise;
    if (this.disposed) return Promise.resolve();
    this.loadState = { status: "loading" };
    this.loadPromise = this.loadPack()
      .then((pack) => this.setPack(pack))
      .catch((error: unknown) => {
        if (this.disposed) return;
        this.loadState = {
          status: "failed",
          message: error instanceof Error ? error.message : "Unable to load the Planck CMB pack",
        };
      });
    return this.loadPromise;
  }

  update({
    weight,
    originOffset,
    temperatureField = "observed",
    pointScale = 1,
  }: ObservableUniverseLayerUpdate) {
    const normalizedWeight = clamp(weight, 0, 1);
    if (normalizedWeight > 0.003 && this.loadState.status === "idle") void this.preload();
    const visible = this.loadState.status === "ready" && normalizedWeight > 0.003;
    this.root.visible = visible;
    if (!visible || this.loadState.status !== "ready") return;
    const readyState = this.loadState;

    this.root.position.copy(originOffset).multiplyScalar(-1);
    this.temperatureField = temperatureField;
    for (const [field, points] of this.cmbPoints) {
      points.visible = field === temperatureField;
      points.material.opacity = CMB_BASE_OPACITY[field] * normalizedWeight;
      points.material.size = getObservableUniverseCmbPointSize(
        readyState.cmbRadiusMpc,
        readyState.runtimeNside,
        pointScale,
      );
    }
    this.deepTimeMaterials.forEach((material, index) => {
      material.opacity = DEEP_TIME_OPACITIES[index] * normalizedWeight;
    });
  }

  getLoadState(): ObservableUniverseLoadState {
    return { ...this.loadState };
  }

  createSurfaceTexture(field: CmbTemperatureField = this.temperatureField): Texture | undefined {
    const raster = this.surfaceRasters.get(field);
    if (!raster) return undefined;
    const texture = new DataTexture(
      raster.pixels,
      raster.width,
      raster.height,
      RGBAFormat,
      UnsignedByteType,
    );
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }

  getVisibleSampleCount() {
    if (!this.root.visible || this.loadState.status !== "ready") return 0;
    return this.temperatureField === "observed"
      ? this.loadState.observedSampleCount
      : this.loadState.inpaintedSampleCount;
  }

  getVisibleDeepTimeSampleCount() {
    if (!this.root.visible || !this.deepTimeRoot.visible) return 0;
    return this.deepTimeRoot.children.reduce((total, child) => {
      if (!(child instanceof Points)) return total;
      return total + child.geometry.attributes.position.count;
    }, 0);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    for (const points of this.cmbPoints.values()) {
      points.geometry.dispose();
      points.material.dispose();
    }
    this.cmbPoints.clear();
    for (const child of this.deepTimeRoot.children) {
      if (child instanceof Points) child.geometry.dispose();
    }
    for (const material of this.deepTimeMaterials) material.dispose();
    this.deepTimeMaterials.length = 0;
    this.pack = undefined;
    this.surfaceRasters.clear();
    this.root.clear();
    this.root.visible = false;
  }

  private setPack(pack: PlanckCmbBinaryPack) {
    if (this.disposed) return;
    this.pack = pack;
    this.surfaceRasters.set(
      "observed",
      buildObservableUniverseCmbSurfaceRaster(
        pack,
        "observed",
        BONUS_SURFACE_WIDTH,
        BONUS_SURFACE_HEIGHT,
      ),
    );
    this.surfaceRasters.set(
      "inpainted",
      buildObservableUniverseCmbSurfaceRaster(
        pack,
        "inpainted",
        BONUS_SURFACE_WIDTH,
        BONUS_SURFACE_HEIGHT,
      ),
    );
    const cmbRadiusMpc = redshiftToComovingDistanceMpc(PLANCK_2018_LAST_SCATTERING_EVENT.redshift);
    const particleHorizonRadiusMpc = getParticleHorizonMpc();
    const observed = buildObservableUniverseCmbBuffers(pack, "observed", cmbRadiusMpc);
    const inpainted = buildObservableUniverseCmbBuffers(pack, "inpainted", cmbRadiusMpc);
    this.addCmbPoints(observed, pack.header.runtimeNside);
    this.addCmbPoints(inpainted, pack.header.runtimeNside);
    const deepTimeSampleCount = this.buildDeepTimeVolume();
    this.loadState = {
      status: "ready",
      sourceSha256: pack.header.sourceSha256,
      sourceNside: pack.header.sourceNside,
      runtimeNside: pack.header.runtimeNside,
      observedSampleCount: observed.sampleCount,
      inpaintedSampleCount: inpainted.sampleCount,
      deepTimeSampleCount,
      cmbRadiusMpc,
      particleHorizonRadiusMpc,
    };
  }

  private buildDeepTimeVolume() {
    const buffers = buildObservableUniverseFlightVolume();
    const components = [
      ["deep-time-matter-walls", buffers.wallPositionsMpc, buffers.wallColors, 1],
      ["deep-time-evolving-filaments", buffers.filamentPositionsMpc, buffers.filamentColors, 1.7],
      ["deep-time-structure-nodes", buffers.structurePositionsMpc, buffers.structureColors, 2.6],
      [
        "deep-time-diffuse-early-universe",
        buffers.earlyUniversePositionsMpc,
        buffers.earlyUniverseColors,
        1,
      ],
    ] as const;
    let sampleCount = 0;
    for (const [name, positions, colors, size] of components) {
      const material = new PointsMaterial({
        size,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const points = new Points(createDisplayGeometry(positions, colors), material);
      points.name = name;
      points.frustumCulled = false;
      points.userData.provenance = "model-derived";
      points.userData.displaySemantics = "illustrative-matter-field-not-catalogue";
      this.deepTimeMaterials.push(material);
      this.deepTimeRoot.add(points);
      sampleCount += positions.length / 3;
    }
    return sampleCount;
  }

  private addCmbPoints(buffers: ObservableUniverseCmbBuffers, runtimeNside: number) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(buffers.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(buffers.colors, 3));
    const material = new PointsMaterial({
      size: getObservableUniverseCmbPointSize(buffers.radiusMpc, runtimeNside, 1),
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const points = new Points(geometry, material);
    points.name =
      buffers.temperatureField === "observed"
        ? "planck-smica-observed-temperature"
        : "planck-smica-derived-inpainted-temperature";
    points.frustumCulled = false;
    // Transparent matter does not write depth, so paint the CMB backdrop first.
    // Otherwise the full-sky map veils the web even when it is spatially behind it.
    points.renderOrder = -1;
    points.visible = buffers.temperatureField === this.temperatureField;
    points.userData.provenance =
      buffers.temperatureField === "observed"
        ? "observed-component-separated"
        : "derived-inpainted";
    this.cmbPoints.set(buffers.temperatureField, points);
    this.cmbRoot.add(points);
  }
}

function createDisplayGeometry(positionsMpc: Float32Array, colors: Float32Array) {
  const displayPositions = new Float32Array(positionsMpc.length);
  const scale = 1_000_000 * PARSEC_DISPLAY_UNITS;
  for (let index = 0; index < positionsMpc.length; index += 1) {
    displayPositions[index] = positionsMpc[index] * scale;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(displayPositions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

export function buildObservableUniverseCmbBuffers(
  pack: PlanckCmbBinaryPack,
  temperatureField: CmbTemperatureField,
  radiusMpc = redshiftToComovingDistanceMpc(PLANCK_2018_LAST_SCATTERING_EVENT.redshift),
): ObservableUniverseCmbBuffers {
  if (!Number.isFinite(radiusMpc) || radiusMpc <= 0) {
    throw new RangeError("CMB shell radius must be a positive finite value");
  }
  const requiredFlag = temperatureField === "observed" ? OBSERVED_FLAG : INPAINTED_FLAG;
  let sampleCount = 0;
  for (const flag of pack.flags) if ((flag & requiredFlag) !== 0) sampleCount += 1;
  const positions = new Float32Array(sampleCount * 3);
  const colors = new Float32Array(sampleCount * 3);
  const confidence = new Uint8Array(sampleCount);
  const pixelIndices = new Uint32Array(sampleCount);
  const radiusParsecs = radiusMpc * 1_000_000;
  const direction = new Vector3();
  const displayPosition = new Vector3();
  let outputIndex = 0;
  for (let pixelIndex = 0; pixelIndex < pack.header.pixelCount; pixelIndex += 1) {
    if ((pack.flags[pixelIndex] & requiredFlag) === 0) continue;
    healpixNestedPixelToUnitVector(pack.header.runtimeNside, pixelIndex, direction);
    galacticCartesianParsecsToDisplay(
      direction.x * radiusParsecs,
      direction.y * radiusParsecs,
      direction.z * radiusParsecs,
      displayPosition,
    ).toArray(positions, outputIndex * 3);
    const temperature =
      temperatureField === "observed"
        ? pack.observedTemperatureMicrokelvin[pixelIndex]
        : pack.inpaintedTemperatureMicrokelvin[pixelIndex];
    const color = sampleCmbFalseColour(temperature);
    colors.set(color, outputIndex * 3);
    confidence[outputIndex] = pack.confidence[pixelIndex];
    pixelIndices[outputIndex] = pixelIndex;
    outputIndex += 1;
  }
  return {
    positions,
    colors,
    confidence,
    pixelIndices,
    sampleCount,
    radiusMpc,
    temperatureField,
  };
}

export function buildObservableUniverseCmbSurfaceRaster(
  pack: PlanckCmbBinaryPack,
  temperatureField: CmbTemperatureField,
  width = BONUS_SURFACE_WIDTH,
  height = BONUS_SURFACE_HEIGHT,
): ObservableUniverseCmbSurfaceRaster {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new RangeError("CMB surface dimensions must be positive integers");
  }

  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    pixels[offset] = 3;
    pixels[offset + 1] = 7;
    pixels[offset + 2] = 16;
    pixels[offset + 3] = 255;
  }

  const requiredFlag = temperatureField === "observed" ? OBSERVED_FLAG : INPAINTED_FLAG;
  const direction = new Vector3();
  const displayDirection = new Vector3();
  const brushRadius = Math.max(
    1,
    Math.min(4, Math.ceil(Math.sqrt((width * height) / pack.header.pixelCount) * 0.42)),
  );
  let paintedSampleCount = 0;

  for (let pixelIndex = 0; pixelIndex < pack.header.pixelCount; pixelIndex += 1) {
    if ((pack.flags[pixelIndex] & requiredFlag) === 0) continue;
    healpixNestedPixelToUnitVector(pack.header.runtimeNside, pixelIndex, direction);
    galacticCartesianParsecsToDisplay(
      direction.x,
      direction.y,
      direction.z,
      displayDirection,
    ).normalize();
    const longitude = Math.atan2(displayDirection.z, displayDirection.x);
    const latitude = Math.asin(clamp(displayDirection.y, -1, 1));
    const centreX = Math.round((0.5 + longitude / (Math.PI * 2)) * (width - 1));
    const centreY = Math.round((0.5 - latitude / Math.PI) * (height - 1));
    const temperature =
      temperatureField === "observed"
        ? pack.observedTemperatureMicrokelvin[pixelIndex]
        : pack.inpaintedTemperatureMicrokelvin[pixelIndex];
    const color = sampleCmbFalseColour(temperature);
    const red = color[0] * BONUS_SURFACE_BRIGHTNESS * 255;
    const green = color[1] * BONUS_SURFACE_BRIGHTNESS * 255;
    const blue = color[2] * BONUS_SURFACE_BRIGHTNESS * 255;

    for (let offsetY = -brushRadius; offsetY <= brushRadius; offsetY += 1) {
      const y = centreY + offsetY;
      if (y < 0 || y >= height) continue;
      for (let offsetX = -brushRadius; offsetX <= brushRadius; offsetX += 1) {
        if (offsetX ** 2 + offsetY ** 2 > brushRadius ** 2) continue;
        const x = (centreX + offsetX + width) % width;
        const outputOffset = (y * width + x) * 4;
        pixels[outputOffset] = red;
        pixels[outputOffset + 1] = green;
        pixels[outputOffset + 2] = blue;
      }
    }
    paintedSampleCount += 1;
  }

  return { pixels, width, height, paintedSampleCount };
}

export function healpixNestedPixelToUnitVector(
  nside: number,
  pixelIndex: number,
  output = new Vector3(),
) {
  if (!Number.isInteger(nside) || nside <= 0 || (nside & (nside - 1)) !== 0) {
    throw new RangeError("Nested HEALPix NSIDE must be a positive power of two");
  }
  const pixelCount = 12 * nside ** 2;
  if (!Number.isInteger(pixelIndex) || pixelIndex < 0 || pixelIndex >= pixelCount) {
    throw new RangeError("HEALPix pixel index is outside the map");
  }
  const pixelsPerFace = nside ** 2;
  const face = Math.floor(pixelIndex / pixelsPerFace);
  const pixelInFace = pixelIndex % pixelsPerFace;
  const x = compactNestedBits(pixelInFace);
  const y = compactNestedBits(Math.floor(pixelInFace / 2));
  const ringLatitude = HEALPIX_RING_LATITUDE[face] * nside - x - y - 1;
  let ringPixelCount: number;
  let z: number;
  let parityShift: number;
  if (ringLatitude < nside) {
    ringPixelCount = ringLatitude;
    z = 1 - ringPixelCount ** 2 / (3 * nside ** 2);
    parityShift = 0;
  } else if (ringLatitude > 3 * nside) {
    ringPixelCount = 4 * nside - ringLatitude;
    z = -1 + ringPixelCount ** 2 / (3 * nside ** 2);
    parityShift = 0;
  } else {
    ringPixelCount = nside;
    z = ((2 * nside - ringLatitude) * 2) / (3 * nside);
    parityShift = (ringLatitude - nside) & 1;
  }
  let ringPixel = (HEALPIX_RING_LONGITUDE[face] * ringPixelCount + x - y + 1 + parityShift) / 2;
  const ringLength = 4 * ringPixelCount;
  if (ringPixel > ringLength) ringPixel -= ringLength;
  if (ringPixel < 1) ringPixel += ringLength;
  const longitude = (ringPixel - (parityShift + 1) * 0.5) * (Math.PI / (2 * ringPixelCount));
  const radial = Math.sqrt(Math.max(0, 1 - z ** 2));
  return output.set(radial * Math.cos(longitude), radial * Math.sin(longitude), z);
}

export function getObservableUniverseCmbPointSize(
  radiusMpc: number,
  runtimeNside: number,
  pointScale: number,
) {
  if (!Number.isFinite(radiusMpc) || radiusMpc <= 0) {
    throw new RangeError("CMB shell radius must be positive and finite");
  }
  if (!Number.isInteger(runtimeNside) || runtimeNside <= 0) {
    throw new RangeError("CMB runtime NSIDE must be a positive integer");
  }
  const radiusDisplayUnits = radiusMpc * 1_000_000 * PARSEC_DISPLAY_UNITS;
  const angularPixelWidth = Math.sqrt((4 * Math.PI) / (12 * runtimeNside ** 2));
  return radiusDisplayUnits * angularPixelWidth * clamp(pointScale, 0.65, 2.5) * 1.15;
}

const HEALPIX_RING_LATITUDE = Object.freeze([2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4]);
const HEALPIX_RING_LONGITUDE = Object.freeze([1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7]);

function compactNestedBits(value: number) {
  let compacted = 0;
  let outputBit = 0;
  let remaining = value;
  while (remaining > 0) {
    compacted |= (remaining & 1) << outputBit;
    remaining = Math.floor(remaining / 4);
    outputBit += 1;
  }
  return compacted;
}

async function loadBundledPlanckCmbPack() {
  const response = await fetch(DEFAULT_ASSET_URL);
  if (!response.ok) throw new Error(`Bundled Planck CMB pack returned HTTP ${response.status}`);
  return decodePlanckCmbBinaryPack(await response.arrayBuffer());
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
