import type { CrabEvolutionFrame } from "./crabNebulaEvolution";

/** Reintegrate moving parcels with their fixed source display colours. */
export function createCrabEvolutionMedium(resolution = 48) {
  const medium = new Float32Array(resolution ** 3 * 4);
  const scratch = new Float32Array(medium.length);
  const blurred = new Float32Array(medium.length);
  const rgba = new Uint8Array(medium.length);
  return {
    rgba,
    resolution,
    update(positions: Float32Array, colors: Float32Array, frame: CrabEvolutionFrame, stride = 4) {
      medium.fill(0);
      for (let i = 0; i < positions.length; i += 3 * stride) {
        const gx = (positions[i] + 0.5) * resolution - 0.5;
        const gy = (positions[i + 1] + 0.5) * resolution - 0.5;
        const gz = (positions[i + 2] + 0.5) * resolution - 0.5;
        const bx = Math.floor(gx),
          by = Math.floor(gy),
          bz = Math.floor(gz);
        for (let dz = 0; dz < 2; dz++)
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++) {
              const x = bx + dx,
                y = by + dy,
                z = bz + dz;
              if (x < 0 || y < 0 || z < 0 || x >= resolution || y >= resolution || z >= resolution)
                continue;
              const weight =
                (dx ? gx - bx : 1 - gx + bx) *
                (dy ? gy - by : 1 - gy + by) *
                (dz ? gz - bz : 1 - gz + bz) *
                stride;
              const offset = ((z * resolution + y) * resolution + x) * 4;
              for (let c = 0; c < 3; c++) medium[offset + c] += colors[i + c] * weight;
              medium[offset + 3] += weight;
            }
      }
      // Broad early emission resolves into a clumpy network during the nonlinear expansion.
      let input = medium,
        output = scratch;
      for (const axisStride of [4, resolution * 4, resolution * resolution * 4]) {
        for (let i = 0; i < medium.length; i++) {
          const coordinate = Math.floor(i / axisStride) % resolution;
          output[i] =
            input[i] * 0.5 +
            input[i + (coordinate > 0 ? -axisStride : 0)] * 0.25 +
            input[i + (coordinate < resolution - 1 ? axisStride : 0)] * 0.25;
        }
        input = output;
        output = output === scratch ? blurred : scratch;
      }
      const blur = 1 - frame.detail;
      for (let i = 0; i < rgba.length; i += 4) {
        const density = medium[i + 3] * (1 - blur) + input[i + 3] * blur;
        for (let c = 0; c < 3; c++)
          rgba[i + c] =
            density > 0
              ? Math.round(
                  Math.min(1, (medium[i + c] * (1 - blur) + input[i + c] * blur) / density) * 255,
                )
              : 0;
        rgba[i + 3] = Math.round((1 - Math.exp(-density * 0.3)) * 255);
      }
    },
  };
}
