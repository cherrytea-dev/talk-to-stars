import { describe, expect, it } from "vitest";

import {
  getObservableUniverseLegend,
  getObservableUniverseRadialAxisLabel,
  PLANCK_SMICA_BEAM_DISCLOSURE,
  sampleCmbFalseColour,
} from "./observableUniverseVisual";

describe("L11 observable-universe visual semantics", () => {
  it("uses a bounded diverging false-colour scale around zero anisotropy", () => {
    expect(sampleCmbFalseColour(-1_000)).toEqual(sampleCmbFalseColour(-500));
    expect(sampleCmbFalseColour(1_000)).toEqual(sampleCmbFalseColour(500));
    expect(sampleCmbFalseColour(-180)[2]).toBeGreaterThan(sampleCmbFalseColour(180)[2]);
    expect(sampleCmbFalseColour(180)[0]).toBeGreaterThan(sampleCmbFalseColour(-180)[0]);
  });

  it("keeps the near-zero sky dark and avoids pale highlights across the temperature scale", () => {
    const luminance = ([red, green, blue]: readonly number[]) =>
      red * 0.2126 + green * 0.7152 + blue * 0.0722;

    expect(luminance(sampleCmbFalseColour(0))).toBeLessThan(0.2);
    for (let temperature = -1_000; temperature <= 1_000; temperature += 1) {
      const colour = sampleCmbFalseColour(temperature);
      expect(luminance(colour)).toBeLessThan(0.36);
      expect(Math.min(...colour)).toBeLessThan(0.3);
      expect(colour.every((channel) => channel >= 0 && channel <= 1)).toBe(true);
    }
  });

  it("keeps inpainted temperature derived and removes retired guide legends", () => {
    expect(getObservableUniverseLegend("observed")).toEqual([
      expect.objectContaining({ id: "deep-time-volume", provenance: "model-derived" }),
      expect.objectContaining({
        id: "cmb-temperature",
        provenance: "observed-component-separated",
      }),
      expect.objectContaining({ id: "cmb-confidence-mask", provenance: "quality-mask" }),
    ]);
    expect(getObservableUniverseLegend("inpainted")[1]).toMatchObject({
      provenance: "derived-inpainted",
      disclosure: expect.stringContaining("not a direct observation"),
    });
  });

  it("discloses the embedded beam and model-derived radial axis", () => {
    expect(PLANCK_SMICA_BEAM_DISCLOSURE).toMatchObject({
      field: "INT_BEAM",
      multipoles: [0, 4096],
    });
    expect(getObservableUniverseRadialAxisLabel("redshift")).toBe("Redshift z");
    expect(getObservableUniverseRadialAxisLabel("lookback-time")).toContain("Gyr");
    expect(getObservableUniverseRadialAxisLabel("comoving-distance")).toContain("Model-derived");
  });
});
