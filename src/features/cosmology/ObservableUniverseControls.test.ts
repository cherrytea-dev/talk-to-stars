import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  ObservableUniverseControls,
  type ObservableUniverseControlsProps,
} from "./ObservableUniverseControls";

const CALLBACKS = {
  onRadialModeChange: vi.fn(),
  onTemperatureFieldChange: vi.fn(),
  onPointScaleChange: vi.fn(),
};

function renderControls(props: Omit<ObservableUniverseControlsProps, keyof typeof CALLBACKS>) {
  return renderToStaticMarkup(
    createElement(ObservableUniverseControls, { ...props, ...CALLBACKS }),
  );
}

describe("ObservableUniverseControls", () => {
  it("renders the observed CMB, radial modes and embedded beam disclosure", () => {
    const markup = renderControls({
      journeyProgress: 1,
      distanceFromObserverMpc: 13_950,
      lookbackTimeGyr: 13.796,
      redshift: 2_400,
      phase: "particle-horizon",
      radialMode: "lookback-time",
      temperatureField: "observed",
      pointScale: 1,
      loadStatus: "ready",
      loadMessage: null,
    });

    expect(markup).toContain("L11 · Observable universe");
    expect(markup).toContain("100% to visible-sphere exit · L11bonus");
    expect(markup).toContain("Flight through the fixed observer-event past light cone");
    expect(markup).toContain("Lookback time (Gyr)");
    expect(markup).toContain("Planck SMICA temperature");
    expect(markup).toContain('data-provenance="observed-component-separated"');
    expect(markup).toContain("INT_BEAM");
    expect(markup).toContain("multipoles ℓ=0…4096");
    expect(markup).toContain("Planck PR3 source documentation");
    expect(markup).not.toContain("reference circles");
    expect(markup).not.toContain('type="checkbox"');
  });

  it("labels the optional continuous map as derived inpainted display", () => {
    const markup = renderControls({
      journeyProgress: 0.5,
      distanceFromObserverMpc: 10_500,
      lookbackTimeGyr: 13.1,
      redshift: 7.67,
      phase: "reionization-and-dark-ages",
      radialMode: "comoving-distance",
      temperatureField: "inpainted",
      pointScale: 1.25,
      loadStatus: "loading",
      loadMessage: null,
    });

    expect(markup).toContain("Model-derived comoving distance (Mpc)");
    expect(markup).toContain("10,500 Mpc");
    expect(markup).toContain("Deep-time flight volume");
    expect(markup).toContain("not observed DESI coverage");
    expect(markup).toContain("Planck SMICA inpainted display");
    expect(markup).toContain('data-provenance="derived-inpainted"');
    expect(markup).toContain("not a direct observation");
    expect(markup).toContain("1.25×");
  });
});
