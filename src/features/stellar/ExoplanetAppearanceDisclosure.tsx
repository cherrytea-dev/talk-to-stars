import { useEffect, useState } from "react";
import type { AssetDisplayMode } from "../solar/assetManifest";
import { VISUAL_ASSETS_BY_ID } from "../solar/assetManifest";
import type { ExtrasolarBody } from "./exomoonCatalog";
import { loadExoplanetAppearanceCatalog } from "./exoplanetCatalogLoader";

type AppearanceCatalog = typeof import("./exoplanetAppearanceCatalog");
export function ExoplanetAppearanceDisclosure({
  planet,
  mode,
}: {
  planet: ExtrasolarBody;
  mode: AssetDisplayMode;
}) {
  const [catalog, setCatalog] = useState<AppearanceCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (planet.fictional || mode === "scientific") return;
    let cancelled = false;
    void loadExoplanetAppearanceCatalog()
      .then((loaded) => {
        if (!cancelled) setCatalog(loaded);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [planet.id, planet.fictional, mode]);
  if (planet.fictional) return null;
  if (mode === "scientific")
    return (
      <p className="object-fact" data-testid="exoplanet-appearance-disclosure">
        Scientific appearance · plain illustrative catalogue colour. Artistic surface textures are
        disabled.
      </p>
    );
  if (!catalog)
    return (
      <p className="object-fact" data-testid="exoplanet-appearance-disclosure">
        {failed
          ? "Illustrative catalogue-colour fallback; appearance evidence is unavailable."
          : "Loading illustrative appearance details…"}
      </p>
    );
  const choice = catalog.getCataloguedExoplanetAppearance(planet);
  const asset = choice.assetId ? VISUAL_ASSETS_BY_ID.get(choice.assetId) : undefined;
  const label = {
    "rocky-style": "Rocky",
    "envelope-style": "Atmospheric",
    "giant-style": "Giant",
    uncertain: "Uncertain",
  }[choice.family];
  return (
    <section
      className="object-fact"
      data-testid="exoplanet-appearance-disclosure"
      aria-label="Illustrative appearance"
    >
      <strong>Illustrative appearance · {label}</strong>
      <p>{choice.reason}</p>
      <p>
        Surface: {asset?.id.replace("sbs-lab-", "").replace(/-/g, " ") ?? "catalogue colour"}.
        {choice.scarletKelvin
          ? "Illustrative copper belts with glowing scarlet cloud edges."
          : "Artistic map tinted with the catalogue display colour; not an observed surface."}
      </p>
      <details>
        <summary>Appearance sources and assumptions</summary>
        <ul>
          {choice.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p>
          {"radiusErrors" in planet ? (
            <a href={planet.sourceUrl} target="_blank" rel="noreferrer">
              Published radius model
            </a>
          ) : (
            <>
              NASA appearance-evidence snapshot: {catalog.EXOPLANET_APPEARANCE_SOURCE.retrievedAt}.
            </>
          )}{" "}
          Texture loading failures retain the plain colour fallback.
        </p>
        {asset ? (
          <p>
            <a
              href="https://screamingbrainstudios.itch.io/planet-texture-pack-1"
              target="_blank"
              rel="noreferrer"
            >
              {asset.attribution}
            </a>{" "}
            ·{" "}
            <a href={asset.license.url} target="_blank" rel="noreferrer">
              {asset.license.label}
            </a>
          </p>
        ) : null}
      </details>
    </section>
  );
}
