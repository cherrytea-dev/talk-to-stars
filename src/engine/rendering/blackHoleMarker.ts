import { CanvasTexture, SRGBColorSpace } from "three/webgpu";
import type { BlackHoleMetadata } from "../../features/cosmos/blackHoleTypes";
import { worldSizeForScreenPixels } from "../../features/stellar/stellarLod";
import { BLACK_HOLE_FLOW_OUTER_RADIUS_RS } from "./blackHoleLod";

/** A distant navigation hint, not a resolved disk or an observation of emission. */
export function sampleBlackHoleMarker(x: number, y: number, accreting: boolean) {
  const radius = Math.hypot(x, y);
  const core = Math.max(0, Math.min(1, (0.64 - radius) / 0.08)) * 0.92;
  const azimuth = Math.atan2(y, x) + 0.65;
  const crescent = Math.pow(Math.max(0, Math.cos(azimuth)), 0.7);
  const rim =
    Math.exp(-Math.pow((radius - 0.73) / 0.105, 2)) *
    crescent *
    Math.min(1, Math.max(0, (radius - 0.56) / 0.08));
  const alpha = Math.max(core, rim * (accreting ? 0.88 : 0.58));
  const tint = accreting ? [225, 157, 94] : [155, 180, 198];
  return [tint[0] * rim, tint[1] * rim, tint[2] * rim, alpha * 255];
}

export function createBlackHoleMarkerTexture(activity?: BlackHoleMetadata["activity"]) {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) {
    const pixels = context.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        pixels.data.set(
          sampleBlackHoleMarker(
            ((x + 0.5) / size) * 2 - 1,
            ((y + 0.5) / size) * 2 - 1,
            activity === undefined || activity === "accreting",
          ),
          (y * size + x) * 4,
        );
      }
    }
    context.putImageData(pixels, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function getBlackHoleMarkerLayout(
  cameraDepth: number,
  physicalRadius: number,
  fov: number,
  viewportHeight: number,
  resolvedOpacity: number,
  emphasized: boolean,
) {
  const pixel = worldSizeForScreenPixels(cameraDepth, fov, viewportHeight, 1);
  const diameter = Math.max(pixel * (emphasized ? 10 : 8), physicalRadius * 5.2);
  const markerRadius =
    diameter * 0.5 * (1 - resolvedOpacity) +
    physicalRadius * BLACK_HOLE_FLOW_OUTER_RADIUS_RS * 1.05 * resolvedOpacity;
  return {
    diameter,
    markerRadius,
    // Keep a 26px hit target independently of the visible glyph and its LOD.
    pickRadius: Math.max(pixel * 13, markerRadius * 0.78),
  };
}
