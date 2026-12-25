import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Points,
  PointsMaterial,
  Vector3,
} from "three/webgpu";

import { twoMrsTracerToAtlasPosition } from "../../features/cosmology/nearbyCosmicWebCoordinates";
import {
  decodeTwoMrsBinaryPack,
  type TwoMrsBinaryPack,
} from "../../features/cosmology/twoMrsBinaryPack";
import { PARSEC_DISPLAY_UNITS } from "../../features/stellar/coordinates";

const DEFAULT_ASSET_URL = "/assets/nearby-cosmic-web/nearby-cosmic-web.bin";
const TRACER_BASE_OPACITY = 0.82;
const TRACER_BASE_SIZE_MPC = 0.18;
const L9_GOLD_LOW = new Color("#b79535");
const L9_TRACER_HIGH = new Color("#fff6cf");

export interface NearbyCosmicWebLayerUpdate {
  weight: number;
  originOffset: Vector3;
  pointScale?: number;
}

export interface NearbyCosmicWebTracerBuffers {
  positions: Float32Array;
  colors: Float32Array;
  visibleTracerCount: number;
  unpositionedTracerCount: number;
}

export type NearbyCosmicWebLoadState =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "ready";
      catalogueTracerCount: number;
      visibleTracerCount: number;
      unpositionedTracerCount: number;
    }
  | { status: "failed"; message: string };

type PackLoader = () => Promise<TwoMrsBinaryPack>;

/**
 * Runtime-only Atlas layer for the accepted L9 view: catalogued 2MRS tracers.
 * Density tiles and inferred branches deliberately remain Visual Lab experiments.
 */
export class NearbyCosmicWebLayer {
  readonly root = new Group();

  private points?: Points<BufferGeometry, PointsMaterial>;
  private loadState: NearbyCosmicWebLoadState = { status: "idle" };
  private loadPromise?: Promise<void>;
  private disposed = false;

  constructor(private readonly loadPack: PackLoader = loadBundledTwoMrsPack) {
    this.root.name = "nearby-cosmic-web-tracers";
    this.root.visible = false;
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
          message: error instanceof Error ? error.message : "Unable to load the bundled 2MRS pack",
        };
      });
    return this.loadPromise;
  }

  update({ weight, originOffset, pointScale = 1 }: NearbyCosmicWebLayerUpdate) {
    const normalizedWeight = clamp(weight, 0, 1);
    if (normalizedWeight > 0.003 && this.loadState.status === "idle") void this.preload();
    const visible = this.loadState.status === "ready" && normalizedWeight > 0.003;
    this.root.visible = visible;
    if (!visible || !this.points) return;

    this.root.position.copy(originOffset).multiplyScalar(-1);
    this.points.material.opacity = TRACER_BASE_OPACITY * normalizedWeight;
    this.points.material.size = getNearbyCosmicWebTracerSize(pointScale);
  }

  getLoadState(): NearbyCosmicWebLoadState {
    return { ...this.loadState };
  }

  getVisibleSampleCount() {
    return this.root.visible && this.loadState.status === "ready"
      ? this.loadState.visibleTracerCount
      : 0;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    if (this.points) {
      this.points.geometry.dispose();
      this.points.material.dispose();
      this.points = undefined;
    }
    this.root.clear();
    this.root.visible = false;
  }

  private setPack(pack: TwoMrsBinaryPack) {
    if (this.disposed) return;
    const buffers = buildNearbyCosmicWebTracerBuffers(pack);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(buffers.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(buffers.colors, 3));
    const material = new PointsMaterial({
      size: getNearbyCosmicWebTracerSize(1),
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    this.points = new Points(geometry, material);
    this.points.name = "2mrs-catalogued-tracers";
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.root.add(this.points);
    this.loadState = {
      status: "ready",
      catalogueTracerCount: pack.header.tracerCount,
      visibleTracerCount: buffers.visibleTracerCount,
      unpositionedTracerCount: buffers.unpositionedTracerCount,
    };
  }
}

export function buildNearbyCosmicWebTracerBuffers(
  pack: Pick<TwoMrsBinaryPack, "tracers">,
): NearbyCosmicWebTracerBuffers {
  const positions: number[] = [];
  const colors: number[] = [];
  const workingColor = new Color();
  let unpositionedTracerCount = 0;

  for (const tracer of pack.tracers) {
    const projected = twoMrsTracerToAtlasPosition(tracer);
    if (!projected) {
      unpositionedTracerCount += 1;
      continue;
    }
    projected.position.toArray(positions, positions.length);
    const brightness = clamp((12.2 - tracer.extinctionCorrectedKsMagnitude) / 5, 0.22, 1);
    workingColor.copy(L9_GOLD_LOW).lerp(L9_TRACER_HIGH, brightness);
    workingColor.toArray(colors, colors.length);
  }

  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    visibleTracerCount: positions.length / 3,
    unpositionedTracerCount,
  };
}

export function getNearbyCosmicWebTracerSize(pointScale: number) {
  const normalizedScale = clamp(pointScale, 0.5, 4);
  return TRACER_BASE_SIZE_MPC * 1_000_000 * PARSEC_DISPLAY_UNITS * normalizedScale;
}

async function loadBundledTwoMrsPack() {
  const response = await fetch(DEFAULT_ASSET_URL);
  if (!response.ok) {
    throw new Error(`Bundled 2MRS pack returned HTTP ${response.status}`);
  }
  return decodeTwoMrsBinaryPack(await response.arrayBuffer());
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
