import type { StellarAppearanceModel, StellarParameterEstimate } from "./stellarCatalog";

function estimate(value: StellarParameterEstimate, digits: number) {
  return `${value.value.toFixed(digits)} (+${value.plus.toFixed(digits)}/−${value.minus.toFixed(digits)})`;
}

export function StellarAppearanceFacts({ model }: { model: StellarAppearanceModel }) {
  const fit = model.published;
  return (
    <section aria-label="Stellar appearance evidence">
      <p className="object-fact">
        {model.basis === "published-atmosphere-fit"
          ? "PUBLISHED ATMOSPHERE / EVOLUTION FIT"
          : model.basis === "population-k-model"
            ? "ILLUSTRATIVE POPULATION MODEL"
            : "UNKNOWN PARAMETERS · DISPLAY PROXY"}
      </p>
      <dl>
        <div>
          <dt>{fit ? "Spectral range" : "Published population"}</dt>
          <dd>{fit?.spectralType ?? model.population ?? "Unknown"}</dd>
        </div>
        <div>
          <dt>{fit ? "Effective temperature · fit" : "Temperature · model prior"}</dt>
          <dd>
            {fit
              ? `${estimate(fit.temperatureKelvin, 0)} K`
              : model.temperatureKelvin === undefined
                ? "Unknown"
                : `≈ ${model.temperatureKelvin.toLocaleString("en-US")} K`}
          </dd>
        </div>
        <div>
          <dt>{fit ? "Radius · fit" : "Radius · illustrative"}</dt>
          <dd>
            {fit
              ? `${estimate(fit.radiusSolar, 2)} R☉`
              : model.basis === "neutral"
                ? "Unknown · 1 R☉ display proxy"
                : `≈ ${model.radiusSolar.toFixed(1)} R☉`}
          </dd>
        </div>
        <div>
          <dt>{fit ? "log₁₀(L/L☉) · fit" : "Bolometric luminosity · illustrative"}</dt>
          <dd>
            {fit
              ? `${estimate(fit.logLuminositySolar, 2)} dex`
              : model.luminositySolar === undefined
                ? "Unknown"
                : `≈ ${model.luminositySolar.toPrecision(2)} L☉`}
          </dd>
        </div>
      </dl>
      <p className="object-fact">{model.description}</p>
    </section>
  );
}
