import { V404_LAB_DONOR } from "./visualLabCatalog";
import { useEffect, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import {
  STELLAR_SURFACES,
  type LabCoronaMode,
  type StellarSurfaceId,
} from "./stellarSurfaceCatalog";

export function StellarSurfaceControls({ lab }: { lab: VisualLab | null }) {
  const [surface, setSurface] = useState<StellarSurfaceId>("photosphere");
  const [corona, setCorona] = useState<LabCoronaMode>("rim");
  const [spicules, setSpicules] = useState(false);
  useEffect(() => {
    lab?.setStellarSurface(surface, corona, spicules);
  }, [lab, surface, corona, spicules]);

  return (
    <section className="visual-lab__tuning" aria-label="Stellar surface comparison">
      <div className="visual-lab__object-grid" style={{ gridColumn: "1 / -1" }}>
        {STELLAR_SURFACES.map(({ id, name, note }) => (
          <button
            key={id}
            type="button"
            aria-pressed={surface === id}
            className={surface === id ? "is-active" : ""}
            onClick={() => setSurface(id)}
          >
            <span>{name}</span>
            <small>{note}</small>
          </button>
        ))}
      </div>
      <CoronaChoices mode={corona} onChange={setCorona} />
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={spicules}
          onChange={(event) => setSpicules(event.target.checked)}
        />
        <span>Show legacy spicules</span>
      </label>
      <div className="visual-lab__object-grid" style={{ gridColumn: "1 / -1" }}>
        <button type="button" onClick={() => lab?.setStellarSurfaceView("disk")}>
          Full disk
        </button>
        <button type="button" onClick={() => lab?.setStellarSurfaceView("limb")}>
          Limb close-up
        </button>
      </div>
      <p className="visual-lab__hint">
        The 2D limb uses sidigrid’s CC0 shader. The 3D study samples flowing plasma above the
        surface.
      </p>
      <a
        className="visual-lab__hint"
        href="/assets/stellar-surface-lab/credits.txt"
        target="_blank"
        rel="noreferrer"
      >
        Surface credits and licenses ↗
      </a>
    </section>
  );
}

function CoronaChoices({
  mode,
  onChange,
}: {
  mode: LabCoronaMode;
  onChange: (next: LabCoronaMode) => void;
}) {
  return (
    <div
      className="visual-lab__object-grid"
      role="group"
      aria-label="Corona comparison"
      style={{ gridColumn: "1 / -1" }}
    >
      {(
        [
          ["atlas", "Legacy halo"],
          ["rim", "2D limb"],
          ["volume", "3D plasma"],
        ] as const
      ).map(([id, name]) => (
        <button
          key={id}
          type="button"
          className={id === mode ? "is-active" : ""}
          aria-pressed={id === mode}
          onClick={() => onChange(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function StarsComparisonControls({
  lab,
  starId,
}: {
  lab: VisualLab | null;
  starId: string;
}) {
  const [mode, setMode] = useState<LabCoronaMode>(() =>
    new URLSearchParams(window.location.search).get("corona") === "3d" ? "volume" : "rim",
  );
  useEffect(() => {
    lab?.setStarComparison(mode);
  }, [lab, mode]);
  return (
    <section aria-label="Photosphere comparison">
      <p className="eyebrow">Photosphere · corona comparison</p>
      {starId !== V404_LAB_DONOR.id && <CoronaChoices mode={mode} onChange={setMode} />}
      <div className="visual-lab__object-grid">
        <button type="button" onClick={() => lab?.setStellarSurfaceView("disk", starId)}>
          Full disk
        </button>
        <button type="button" onClick={() => lab?.setStellarSurfaceView("limb", starId)}>
          Limb close-up
        </button>
      </div>
      <p className="visual-lab__hint">
        Both Photosphere views use each sample’s colour and shape. Drag to orbit the selected
        star.
      </p>
    </section>
  );
}
