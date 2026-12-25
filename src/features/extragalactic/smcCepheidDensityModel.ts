import { Vector3 } from "three/webgpu";

import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import {
  getSmcResolvedCepheidCentrePosition,
  getSmcResolvedCepheidPosition,
  SMC_RESOLVED_CEPHEIDS,
} from "./smcResolvedCepheids";

export const SMC_CEPHEID_DENSITY_SAMPLES_PER_TRACER = 2;
export const SMC_CEPHEID_DENSITY_SKY_KERNEL_PARSECS = 180;
export const SMC_CEPHEID_DENSITY_RADIAL_KERNEL_PARSECS = 600;
export const SMC_CEPHEID_DENSITY_SAMPLE_COUNT =
  SMC_RESOLVED_CEPHEIDS.length * SMC_CEPHEID_DENSITY_SAMPLES_PER_TRACER;

/**
 * Deterministic display samples for a kernel-density view of the published
 * Cepheid field. These are not additional stars and must remain model samples
 * in telemetry and provenance UI.
 */
export function buildSmcCepheidDensityOffsets() {
  const centre = getSmcResolvedCepheidCentrePosition();
  const radial = centre.clone().normalize();
  const tangentA = new Vector3(0, 1, 0).cross(radial).normalize();
  const tangentB = radial.clone().cross(tangentA).normalize();
  const offsets: number[] = [];

  for (const record of SMC_RESOLVED_CEPHEIDS) {
    const recordOffset = getSmcResolvedCepheidPosition(record).sub(centre);
    const random = seededRandom(record.id);
    for (let sample = 0; sample < SMC_CEPHEID_DENSITY_SAMPLES_PER_TRACER; sample += 1) {
      const skyA = gaussian(random) * SMC_CEPHEID_DENSITY_SKY_KERNEL_PARSECS;
      const skyB = gaussian(random) * SMC_CEPHEID_DENSITY_SKY_KERNEL_PARSECS;
      const lineOfSight = gaussian(random) * SMC_CEPHEID_DENSITY_RADIAL_KERNEL_PARSECS;
      const point = recordOffset
        .clone()
        .addScaledVector(tangentA, skyA * PARSEC_DISPLAY_UNITS)
        .addScaledVector(tangentB, skyB * PARSEC_DISPLAY_UNITS)
        .addScaledVector(radial, lineOfSight * PARSEC_DISPLAY_UNITS);
      offsets.push(point.x, point.y, point.z);
    }
  }

  return offsets;
}

function gaussian(random: () => number) {
  const u = Math.max(Number.EPSILON, random());
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function seededRandom(key: string) {
  let seed = 2_166_136_261;
  for (let index = 0; index < key.length; index += 1) {
    seed ^= key.charCodeAt(index);
    seed = Math.imul(seed, 16_777_619);
  }
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 0x1_0000_0000;
  };
}
