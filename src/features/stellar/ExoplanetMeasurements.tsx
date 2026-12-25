import { useState } from "react";
import type {
  AppearanceMeasurement,
  ExoplanetAppearanceEvidence,
} from "./exoplanetAppearanceEvidence";
import { loadExoplanetAppearanceCatalog } from "./exoplanetCatalogLoader";
import type { ExtrasolarBody } from "./exomoonCatalog";

function measurementText(measure: AppearanceMeasurement, unit: string) {
  if (measure.value === null) return "Unavailable";
  const limit = measure.limit === 1 ? "< " : measure.limit === -1 ? "> " : "";
  const bounds = [measure.errorPlus, measure.errorMinus]
    .map((error, index) => (error === null ? "unknown" : (index ? "−" : "+") + Math.abs(error)))
    .join(" / ");
  return `${limit}${measure.value} ${unit} · errors ${bounds} · ${measure.origin}`;
}

function fittedValue(value: number, unit: string, [minus, plus]: readonly [number, number]) {
  return `${+value.toFixed(5)} ${unit} (−${+minus.toFixed(5)} / +${+plus.toFixed(5)})`;
}

export function ExoplanetMeasurements({ planet }: { planet: ExtrasolarBody }) {
  const fitted = "radiusErrors" in planet;
  const [evidence, setEvidence] = useState<ExoplanetAppearanceEvidence | null>();
  const [error, setError] = useState(false);
  return (
    <details
      onToggle={(event) => {
        if (fitted || !event.currentTarget.open || evidence !== undefined) return;
        setError(false);
        void loadExoplanetAppearanceCatalog()
          .then((catalog) =>
            setEvidence(catalog.EXOPLANET_APPEARANCE_EVIDENCE.get(planet.name) ?? null),
          )
          .catch(() => setError(true));
      }}
    >
      <summary>Catalogue measurements and uncertainties</summary>
      <a href={planet.sourceUrl} target="_blank" rel="noreferrer">
        {fitted ? "Published model" : "Planet catalogue source"}
      </a>
      {fitted ? (
        <>
          <p>Model estimates with 68.3% intervals</p>
          <dl>
            <div>
              <dt>Radius</dt>
              <dd>{fittedValue(planet.radiusEarth, "R⊕", planet.radiusErrors)}</dd>
            </div>
            {"periodErrors" in planet ? (
              <div>
                <dt>Orbital period</dt>
                <dd>{fittedValue(planet.orbitalPeriodDays, "d", planet.periodErrors)}</dd>
              </div>
            ) : (
              <div>
                <dt>Mass</dt>
                <dd>{fittedValue(planet.massJupiter, "M♃", planet.massErrorsJupiter)}</dd>
              </div>
            )}
          </dl>
          {"alternativePeriods" in planet && (
            <p>
              {planet.alternativePeriods.length
                ? `The gap between two dips also allows periods of ${planet.alternativePeriods.join(" or ")} days.`
                : "Only one possible transit was seen, so the period is inferred from its shape."}
            </p>
          )}
        </>
      ) : evidence ? (
        <dl>
          {(
            [
              ["Radius", evidence.radius, "R⊕"],
              [`Mass (${evidence.massProvenance})`, evidence.mass, "M⊕"],
              ["Equilibrium temperature", evidence.equilibriumTemperature, "K"],
            ] as const
          ).map(([label, measurement, unit]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {measurementText(measurement, unit)}{" "}
                {measurement.referenceUrl && (
                  <a href={measurement.referenceUrl} target="_blank" rel="noreferrer">
                    Reference
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>
          {error
            ? "Measurement catalogue unavailable. Reopen to retry."
            : evidence === null
              ? "No measurement row in the pinned snapshot."
              : "Loading measurements…"}
        </p>
      )}
    </details>
  );
}
