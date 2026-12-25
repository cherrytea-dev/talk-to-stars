import { describe, expect, it } from "vitest";

import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import {
  buildSmcCepheidDensityOffsets,
  SMC_CEPHEID_DENSITY_SAMPLE_COUNT,
} from "./smcCepheidDensityModel";

describe("SMC Cepheid density display model", () => {
  it("builds a deterministic model sample set", () => {
    const first = buildSmcCepheidDensityOffsets();
    const second = buildSmcCepheidDensityOffsets();
    expect(first).toHaveLength(SMC_CEPHEID_DENSITY_SAMPLE_COUNT * 3);
    expect(first.slice(0, 30)).toEqual(second.slice(0, 30));
  });

  it("keeps the smoothed field centred near the catalogue population", () => {
    const offsets = buildSmcCepheidDensityOffsets();
    let x = 0;
    let y = 0;
    let z = 0;
    for (let index = 0; index < offsets.length; index += 3) {
      x += offsets[index];
      y += offsets[index + 1];
      z += offsets[index + 2];
    }
    const samples = offsets.length / 3;
    const centroidParsecs = Math.hypot(x / samples, y / samples, z / samples) / PARSEC_DISPLAY_UNITS;
    expect(centroidParsecs).toBeLessThan(5_000);
  });
});
