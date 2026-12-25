import { useEffect, useMemo, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import { getCataloguedExoplanetAppearance } from "../features/stellar/exoplanetAppearanceCatalog";
import { VISUAL_LAB_TRAPPIST_PLANETS } from "./visualLabCatalog";

export default function TrappistSurfaceControls({
  lab,
  selectedId,
}: {
  lab: VisualLab | null;
  selectedId: string;
}) {
  const [scientific, setScientific] = useState(false);
  const surfaces = useMemo(
    () =>
      VISUAL_LAB_TRAPPIST_PLANETS.map((planet) => ({
        planet,
        choice: getCataloguedExoplanetAppearance(planet, scientific ? "scientific" : "visual"),
      })),
    [scientific],
  );
  useEffect(() => {
    lab?.setTrappistSurfaces(surfaces);
  }, [lab, surfaces]);
  const selected = surfaces.find(({ planet }) => planet.id === selectedId);
  return (
    <section className="visual-lab__tuning" aria-label="TRAPPIST-1 surfaces">
      <label>
        Surface display
        <select
          value={scientific ? "scientific" : "visual"}
          onChange={(event) => setScientific(event.target.value === "scientific")}
        >
          <option value="visual">Visual</option>
          <option value="scientific">Scientific</option>
        </select>
      </label>
      <p>
        {scientific
          ? "Scientific shows each planet in its plain catalogue colour."
          : selected && selected.planet.name + ": " + selected.choice.reason}
      </p>
    </section>
  );
}
