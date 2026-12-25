import { CanvasTexture, SRGBColorSpace } from "three/webgpu";

import type { LocalVolumeGalaxyObject } from "../../features/extragalactic/localVolumeRuntimeCatalog";

/** Builds either a transparent DSS2 plate or an explicitly symbolic UNGC marker. */
export function createLocalVolumeGalaxyTexture(definition: LocalVolumeGalaxyObject) {
  const observed = definition.representation === "observed-cutout";
  const size = observed ? 512 : 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return texture;

  if (!observed || !definition.observationPath) {
    drawCatalogueMarker(context, size, definition.representation === "catalogue-marker");
    texture.needsUpdate = true;
    return texture;
  }

  const image = document.createElement("img");
  image.decoding = "async";
  image.addEventListener(
    "load",
    () => {
      context.drawImage(image, 0, 0, size, size);
      const source = context.getImageData(0, 0, size, size);
      const output = context.createImageData(size, size);
      const edgeSamples: number[] = [];
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (x >= 28 && x < size - 28 && y >= 28 && y < size - 28) continue;
          if ((x + y) % 4 !== 0) continue;
          const pixel = (y * size + x) * 4;
          edgeSamples.push(luminanceAt(source.data, pixel));
        }
      }
      edgeSamples.sort((left, right) => left - right);
      const background = edgeSamples[Math.floor(edgeSamples.length / 2)] ?? 0;
      const angle = ((90 - definition.positionAngleDegrees) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const majorRadius = size / 2.7;
      const minorRadius =
        majorRadius *
        Math.max(definition.minorDiameterParsecs / definition.majorDiameterParsecs, 0.12);

      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const pixel = (y * size + x) * 4;
          const signal = luminanceAt(source.data, pixel) - background;
          const dx = x - size / 2;
          const dy = y - size / 2;
          const major = dx * cos + dy * sin;
          const minor = -dx * sin + dy * cos;
          const ellipticalRadius = Math.hypot(major / majorRadius, minor / minorRadius);
          const mask = clamp01((1.18 - ellipticalRadius) / 0.24);
          const alpha = mask * clamp01((signal - 1.2) / 24);
          const value = Math.max(0, Math.min(255, 50 + signal * 4.4));
          output.data[pixel] = value;
          output.data[pixel + 1] = value;
          output.data[pixel + 2] = value;
          output.data[pixel + 3] = Math.round(alpha * 255);
        }
      }
      context.putImageData(output, 0, 0);
      texture.needsUpdate = true;
    },
    { once: true },
  );
  image.src = definition.observationPath;
  return texture;
}

function drawCatalogueMarker(
  context: CanvasRenderingContext2D,
  size: number,
  missingPhysicalExtent: boolean,
) {
  const centre = size / 2;
  const glow = context.createRadialGradient(centre, centre, 0, centre, centre, centre * 0.72);
  glow.addColorStop(0, "rgba(255,255,255,0.88)");
  glow.addColorStop(0.16, "rgba(205,228,255,0.52)");
  glow.addColorStop(1, "rgba(160,205,255,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "rgba(205,232,255,0.92)";
  context.lineWidth = Math.max(1.5, size * 0.045);
  if (missingPhysicalExtent) context.setLineDash([size * 0.11, size * 0.08]);
  context.beginPath();
  context.arc(centre, centre, size * 0.28, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);
}

function luminanceAt(data: Uint8ClampedArray, pixel: number) {
  return data[pixel] * 0.2126 + data[pixel + 1] * 0.7152 + data[pixel + 2] * 0.0722;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}
