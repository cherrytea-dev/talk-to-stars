import {
  getObservableUniverseRadialAxisLabel,
  getObservableUniverseLegend,
  PLANCK_SMICA_BEAM_DISCLOSURE,
  type CmbTemperatureField,
} from "./observableUniverseVisual";
import { PLANCK_PR3_SMICA_L11_SOURCE } from "./observableUniverseContract";
import type { ObservableUniverseRadialMode } from "./observableUniverseCoordinates";
import type { ObservableUniverseFlightPhase } from "./observableUniverseTransition";

const RADIAL_MODES: readonly {
  id: ObservableUniverseRadialMode;
  label: string;
}[] = [
  { id: "redshift", label: "Redshift" },
  { id: "lookback-time", label: "Lookback time" },
  { id: "comoving-distance", label: "Comoving distance" },
];

const PHASE_LABELS: Readonly<Record<ObservableUniverseFlightPhase, string>> = Object.freeze({
  "survey-boundary": "DESI survey boundary",
  "evolving-structure": "evolving large-scale structure",
  "reionization-and-dark-ages": "reionization and dark ages",
  "last-scattering": "last scattering → particle horizon",
  "particle-horizon": "observable horizon",
});

export interface ObservableUniverseControlsProps {
  journeyProgress: number;
  distanceFromObserverMpc: number;
  lookbackTimeGyr: number;
  redshift: number;
  phase: ObservableUniverseFlightPhase;
  radialMode: ObservableUniverseRadialMode;
  temperatureField: CmbTemperatureField;
  pointScale: number;
  loadStatus: "idle" | "loading" | "ready" | "failed";
  loadMessage: string | null;
  onRadialModeChange: (mode: ObservableUniverseRadialMode) => void;
  onTemperatureFieldChange: (field: CmbTemperatureField) => void;
  onPointScaleChange: (scale: number) => void;
}

export function ObservableUniverseControls({
  journeyProgress,
  distanceFromObserverMpc,
  lookbackTimeGyr,
  redshift,
  phase,
  radialMode,
  temperatureField,
  pointScale,
  loadStatus,
  loadMessage,
  onRadialModeChange,
  onTemperatureFieldChange,
  onPointScaleChange,
}: ObservableUniverseControlsProps) {
  const legend = getObservableUniverseLegend(temperatureField);
  return (
    <section
      className="view-control-group observable-universe-controls"
      aria-labelledby="observable-universe-controls-heading"
    >
      <h3 id="observable-universe-controls-heading">L11 · Observable universe</h3>

      <p className="scale-note">
        Flight through the fixed observer-event past light cone · {PHASE_LABELS[phase]}
      </p>
      <p className="scale-note" role={loadStatus === "failed" ? "alert" : undefined}>
        {loadStatus === "ready"
          ? "Planck runtime and model-derived deep-time volume ready"
          : loadStatus === "failed"
            ? `Planck runtime unavailable: ${loadMessage ?? "unknown error"}`
            : loadStatus === "loading"
              ? "Loading checksum-verified Planck runtime and flight volume…"
              : "L11 preloads while the flight approaches the L10–L11 transition"}
      </p>

      <div className="observable-universe-controls__point-scale">
        <span>{getObservableUniverseRadialAxisLabel(radialMode)}</span>
        <output>
          {formatRadialValue(radialMode, distanceFromObserverMpc, lookbackTimeGyr, redshift)}
        </output>
        <progress
          max="1"
          value={journeyProgress}
          aria-label="Flight progress from the DESI boundary to the visible last-scattering sphere"
        />
        <small>{Math.round(journeyProgress * 100)}% to visible-sphere exit · L11bonus</small>
      </div>

      <div className="data-mode-controls" role="group" aria-label="L11 radial coordinate">
        {RADIAL_MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={radialMode === id ? "active" : undefined}
            aria-pressed={radialMode === id}
            onClick={() => onRadialModeChange(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="data-mode-controls" role="group" aria-label="Planck CMB temperature field">
        <button
          type="button"
          className={temperatureField === "observed" ? "active" : undefined}
          aria-pressed={temperatureField === "observed"}
          onClick={() => onTemperatureFieldChange("observed")}
        >
          Observed + mask
        </button>
        <button
          type="button"
          className={temperatureField === "inpainted" ? "active" : undefined}
          aria-pressed={temperatureField === "inpainted"}
          onClick={() => onTemperatureFieldChange("inpainted")}
        >
          Inpainted display
        </button>
      </div>

      <label className="observable-universe-controls__point-scale">
        <span>CMB point scale</span>
        <output>{pointScale.toFixed(2)}×</output>
        <input
          type="range"
          min="0.65"
          max="2.5"
          step="0.05"
          value={pointScale}
          onInput={(event) => onPointScaleChange(Number(event.currentTarget.value))}
        />
      </label>

      <details className="view-notes" open>
        <summary>Scientific meaning + provenance</summary>
        <p className="scale-note">
          The camera is a visualization probe. The observer event remains the Solar System
          barycentre; distance selects lookback epoch and does not create a simultaneous spatial
          slice.
        </p>
        <p className="scale-note">
          {PLANCK_PR3_SMICA_L11_SOURCE.product} · runtime NSIDE{" "}
          {PLANCK_PR3_SMICA_L11_SOURCE.admission.runtimeAsset.nside}.
        </p>
        <div className="observable-universe-controls__legend" aria-label="L11 provenance legend">
          {legend.map((entry) => (
            <div key={entry.id} data-provenance={entry.provenance}>
              <strong>{entry.label}</strong>
              <span>{entry.provenance}</span>
              <small>{entry.disclosure}</small>
            </div>
          ))}
        </div>
        <p className="scale-note observable-universe-controls__beam">
          {PLANCK_SMICA_BEAM_DISCLOSURE.field} · {PLANCK_SMICA_BEAM_DISCLOSURE.text}
        </p>
        <a
          className="observable-universe-controls__source"
          href={PLANCK_PR3_SMICA_L11_SOURCE.documentationUrl}
          target="_blank"
          rel="noreferrer"
        >
          Planck PR3 source documentation
        </a>
      </details>
    </section>
  );
}

function formatRadialValue(
  mode: ObservableUniverseRadialMode,
  distanceFromObserverMpc: number,
  lookbackTimeGyr: number,
  redshift: number,
) {
  if (mode === "lookback-time") return `${lookbackTimeGyr.toFixed(3)} Gyr`;
  if (mode === "comoving-distance")
    return `${Math.round(distanceFromObserverMpc).toLocaleString()} Mpc`;
  if (redshift < 100) return `z = ${redshift.toFixed(redshift < 10 ? 2 : 1)}`;
  return `z = ${redshift.toExponential(2)}`;
}
