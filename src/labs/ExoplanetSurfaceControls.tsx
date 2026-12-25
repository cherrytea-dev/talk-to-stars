import "./ExoplanetSurfaceControls.css";
import { useEffect, useMemo, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import { resolveExoplanetAppearance } from "../features/stellar/exoplanetAppearancePolicy";
import type { AppearanceMeasurement } from "../features/stellar/exoplanetAppearanceEvidence";
import { VISUAL_LAB_TRAPPIST_PLANETS } from "./visualLabCatalog";
import {
  EXOPLANET_TEXTURE_SAMPLES,
  EXOPLANET_TEXTURE_SOURCE_URL,
  type ExoplanetTexturePreviewOptions,
} from "./exoplanetTextureCatalog";

type AutoCatalog = typeof import("./exoplanetAutoPreviewCatalog");
export function ExoplanetSurfaceControls({
  lab,
  onModeChange,
}: {
  lab: VisualLab | null;
  onModeChange: (automatic: boolean) => void;
}) {
  const [mode, setMode] = useState("auto");
  const [catalog, setCatalog] = useState<AutoCatalog | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [planetId, setPlanetId] = useState("trappist-1-e");
  const [search, setSearch] = useState("");
  const [textured, setTextured] = useState(true);
  const [tinted, setTinted] = useState(true);
  const [scientific, setScientific] = useState(false);
  const [color, setColor] = useState("#d1a478");
  useEffect(() => {
    let cancelled = false;
    void import("./exoplanetAutoPreviewCatalog")
      .then((loaded) => {
        if (!cancelled) setCatalog(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);
  const planet = catalog?.EXOPLANET_AUTO_PREVIEW_PLANETS.find((item) => item.id === planetId);
  const evidence = planet ? catalog?.getAppearanceEvidence(planet) : undefined;
  const choice = useMemo(
    () =>
      planet
        ? resolveExoplanetAppearance(planet, evidence, scientific ? "scientific" : "visual")
        : null,
    [planet, evidence, scientific],
  );
  const visiblePlanets = useMemo(() => {
    const matches =
      catalog?.EXOPLANET_AUTO_PREVIEW_PLANETS.filter((item) =>
        item.name.toLowerCase().includes(search.trim().toLowerCase()),
      ).slice(0, 40) ?? [];
    return planet && !matches.includes(planet) ? [planet, ...matches] : matches;
  }, [catalog, search, planet]);
  const options = useMemo<ExoplanetTexturePreviewOptions>(
    () => ({
      textured,
      tinted,
      color,
      ...(mode === "auto"
        ? {
            auto: {
              assetId: choice?.assetId ?? null,
              scarletKelvin: choice?.scarletKelvin,
              planetName: planet?.name ?? "Loading catalogue",
              color: planet?.color ?? color,
            },
          }
        : {}),
    }),
    [textured, tinted, color, mode, choice, planet],
  );
  useEffect(() => {
    lab?.setExoplanetTexturePreview(options);
  }, [lab, options]);
  useEffect(() => {
    onModeChange(mode === "auto");
  }, [mode, onModeChange]);

  return (
    <section
      className="visual-lab__tuning exoplanet-surface-controls"
      aria-label="Exoplanet surface preview"
    >
      <p className="eyebrow">ILLUSTRATIVE SURFACES · LAB ONLY</p>
      <label>
        Preview mode
        <select value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="auto">Auto · catalogue matching</option>
          <option value="samples">All skins · manual comparison</option>
        </select>
      </label>
      {mode === "auto" ? (
        <>
          {!catalog && !loadError ? (
            <p className="visual-lab__hint" role="status">
              Loading catalogue evidence…
            </p>
          ) : null}
          {loadError ? (
            <p className="visual-lab__hint" role="alert">
              Could not load catalogue evidence.{" "}
              <button
                type="button"
                onClick={() => {
                  setLoadError(false);
                  setRetry((value) => value + 1);
                }}
              >
                Retry
              </button>
            </p>
          ) : null}
          <label>
            Find planet or exomoon
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="e.g. TRAPPIST, Kepler-16, GJ 887"
            />
          </label>
          <label>
            Catalogue planet or exomoon
            <select
              value={planetId}
              disabled={!catalog}
              onChange={(event) => setPlanetId(event.target.value)}
            >
              {visiblePlanets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {"periodErrors" in item ? " · exomoon candidate" : ""}
                </option>
              ))}
            </select>
          </label>
          {catalog ? (
            <p className="visual-lab__hint">
              {catalog.EXOPLANET_AUTO_PREVIEW_PLANETS.length.toLocaleString("en-US")} catalogue
              objects · up to 40 search matches plus your selection
            </p>
          ) : null}
          <label className="visual-lab__toggle">
            <input
              type="checkbox"
              checked={scientific}
              onChange={(event) => setScientific(event.target.checked)}
            />
            Scientific comparison
          </label>
          {planet && choice ? (
            <div
              className="visual-lab__hint"
              data-testid="exoplanet-auto-decision"
              aria-live="polite"
            >
              <strong>
                {planet.name} ·{" "}
                {
                  {
                    "rocky-style": "Rocky appearance",
                    "envelope-style": "Atmospheric appearance",
                    "giant-style": "Giant appearance",
                    uncertain: "Uncertain appearance",
                  }[choice.family]
                }
              </strong>
              <p>
                {scientific ? "Scientific comparison: illustrative skin is disabled. " : ""}
                {choice.reason}
              </p>
              <p>
                Skin:{" "}
                {choice.assetId
                  ? EXOPLANET_TEXTURE_SAMPLES.find((item) => item.id === choice.assetId)?.name
                  : "plain"}{" "}
                · stable for this object ID
              </p>
              <details>
                <summary>Evidence and limitations</summary>
                <dl>
                  <div>
                    <dt>Radius</dt>
                    <dd>
                      {measurement(evidence?.radius, "R⊕")} · {evidence?.radius.origin ?? "unknown"}
                    </dd>
                  </div>
                  <div>
                    <dt>Mass</dt>
                    <dd>
                      {measurement(evidence?.mass, "M⊕")} · {evidence?.massProvenance ?? "unknown"}
                    </dd>
                  </div>
                  <div>
                    <dt>Equilibrium temperature</dt>
                    <dd>{measurement(evidence?.equilibriumTemperature, "K")} · model estimate</dd>
                  </div>
                  <div>
                    <dt>Bulk-density illustration input</dt>
                    <dd>
                      {choice.density
                        ? `${choice.density.value.toFixed(2)} g/cm³ (${choice.density.lower.toFixed(2)}–${choice.density.upper.toFixed(2)} from published bounds)`
                        : "Not used"}
                    </dd>
                  </div>
                </dl>
                <ul>
                  {choice.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <p>
                  {"radiusErrors" in planet
                    ? "Published model. Mass and temperature are excluded from this illustration."
                    : `Supplementary NASA snapshot: ${catalog?.EXOPLANET_AUTO_PREVIEW_SOURCE.retrievedAt}.`}{" "}
                  Display colour remains illustrative.
                </p>
                <a href={planet.sourceUrl} target="_blank" rel="noreferrer">
                  Catalogue source
                </a>
                {evidence?.radius.referenceUrl ? (
                  <>
                    {" "}
                    ·{" "}
                    <a href={evidence.radius.referenceUrl} target="_blank" rel="noreferrer">
                      Radius reference
                    </a>
                  </>
                ) : null}
                {evidence?.mass.referenceUrl ? (
                  <>
                    {" "}
                    ·{" "}
                    <a href={evidence.mass.referenceUrl} target="_blank" rel="noreferrer">
                      Mass reference
                    </a>
                  </>
                ) : null}
              </details>
            </div>
          ) : null}
        </>
      ) : (
        <label>
          Planet palette
          <select value={color} onChange={(event) => setColor(event.target.value)}>
            {VISUAL_LAB_TRAPPIST_PLANETS.map((item) => (
              <option key={item.id} value={item.color}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={textured}
          onChange={(event) => setTextured(event.target.checked)}
        />
        Show textures
      </label>
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={tinted}
          onChange={(event) => setTinted(event.target.checked)}
        />
        Tint with planet colour
      </label>
      <p className="visual-lab__hint">
        Auto shows the plain baseline on the left and selected skin on the right. This is an
        artistic interpretation of the available data. Turn tint off for original artwork. All skins
        remain available in manual comparison.
      </p>
      <div className="source-links visual-lab__hint">
        <a href={EXOPLANET_TEXTURE_SOURCE_URL} target="_blank" rel="noreferrer">
          Screaming Brain Studios · Planet Surface Textures
        </a>
        <a
          href="https://creativecommons.org/publicdomain/zero/1.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC0 1.0
        </a>
      </div>
    </section>
  );
}

function measurement(value: AppearanceMeasurement | undefined, unit: string) {
  if (!value || value.value === null) return "Unknown";
  const limit = value.limit === 1 ? "< " : value.limit === -1 ? "> " : "";
  const errors =
    value.errorPlus !== null && value.errorMinus !== null
      ? ` (+${value.errorPlus.toPrecision(3)}, ${value.errorMinus.toPrecision(3)})`
      : "";
  return `${limit}${value.value.toPrecision(4)} ${unit}${errors}`;
}
