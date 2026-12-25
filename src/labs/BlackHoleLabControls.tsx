import { useEffect, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import {
  DEFAULT_BLACK_HOLE_SETTINGS,
  BLACK_HOLE_REFERENCE_INCLINATION_DEGREES,
  type BlackHoleSettings,
} from "../engine/rendering/blackHolePhysics";
import { BLACK_HOLE_SOURCES, SGR_A_BLACK_HOLE_MODEL } from "../engine/rendering/blackHolePhysics";

export function BlackHoleLabControls({ lab, ready }: { lab: VisualLab | null; ready: boolean }) {
  const [settings, setSettings] = useState<BlackHoleSettings>(DEFAULT_BLACK_HOLE_SETTINGS);
  useEffect(() => {
    if (ready) lab?.setBlackHoleSettings(settings);
  }, [lab, ready, settings]);
  const update = (next: Partial<BlackHoleSettings>) =>
    setSettings((current) => ({ ...current, ...next }));
  const { massSolar: mass, schwarzschildRadiusKm: radiusKm } = SGR_A_BLACK_HOLE_MODEL;
  return (
    <section className="visual-lab__tuning" aria-label="Black hole reconstruction">
      <p className="eyebrow">SGR A* · RELATIVISTIC RECONSTRUCTION</p>
      <p className="visual-lab__hint">
        {(mass / 1e6).toFixed(1)} million M☉ · Rₛ ≈ {(radiusKm / 1e6).toFixed(1)} million km. Shadow
        radius 2.598 Rₛ · photon sphere 1.5 Rₛ · ISCO 3 Rₛ.
      </p>
      <label className="visual-lab__cosmic-select">
        <span>Accretion flow</span>
        <select
          aria-label="Accretion flow"
          value={settings.flow}
          onChange={(event) => update({ flow: event.target.value as BlackHoleSettings["flow"] })}
        >
          <option value="thick">Sgr A* · thick hot flow</option>
          <option value="thin">Thin disk · lensing study</option>
        </select>
      </label>
      <div className="visual-lab__object-grid">
        {[
          { label: "Reference · 85°", angle: BLACK_HOLE_REFERENCE_INCLINATION_DEGREES },
          { label: "Sgr A* · 25°", angle: 25 },
          { label: "Oblique · 65°", angle: 65 },
          { label: "Edge-on · 90°", angle: 90 },
          { label: "Face-on · 0°", angle: 0.01 },
        ].map(({ label, angle }) => (
          <button key={label} type="button" onClick={() => lab?.setBlackHoleView(angle)}>
            {label}
          </button>
        ))}
      </div>
      <label>
        <span>Exposure</span>
        <output>{settings.exposure.toFixed(2)}×</output>
        <input
          aria-label="Black hole exposure"
          type="range"
          min="0.3"
          max="4"
          step="0.05"
          value={settings.exposure}
          onChange={(event) => update({ exposure: Number(event.target.value) })}
        />
      </label>
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={settings.animate}
          onChange={(event) => update({ animate: event.target.checked })}
        />
        <span>Animate plasma</span>
      </label>
      <label>
        <span>Plasma time scale</span>
        <output>{settings.timeScale}×</output>
        <input
          aria-label="Plasma time scale"
          type="range"
          min="1"
          max="120"
          step="1"
          value={settings.timeScale}
          onChange={(event) => update({ timeScale: Number(event.target.value) })}
        />
      </label>
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={settings.lensing}
          onChange={(event) => update({ lensing: event.target.checked })}
        />
        <span>Gravitational lensing</span>
      </label>
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={settings.background}
          onChange={(event) => update({ background: event.target.checked })}
        />
        <span>Lensed Gaia background</span>
      </label>
      <p className="visual-lab__hint">
        Schwarzschild null geodesics with gravitational redshift, Doppler beaming and
        emission/absorption through a 3D flow. The ring and secondary disk images emerge from bent
        light paths. Drag to explore the full volume.
      </p>
      <p className="visual-lab__hint">
        Model assumptions: non-spinning black hole, static observer, inner flow edge at the
        Schwarzschild ISCO. Sgr A* likely spins; this study omits Kerr frame dragging and does not
        fit its spin or disk orientation. The 25° view is a low-inclination hypothesis, not a
        measured orientation.
      </p>
      <p className="visual-lab__hint">
        Warm colours encode model emission, not visible-light photography. Plasma structure and grey
        opacity are procedural; this is not a GRMHD reconstruction or an EHT image. The thin disk is
        a comparison, not the preferred physical model of Sgr A*. The Atlas uses the approved
        thin-disk study with an initial 85° inclination; its distant marker remains symbolic.
      </p>
      <div className="source-links visual-lab__hint">
        {BLACK_HOLE_SOURCES.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
            {source.label}
          </a>
        ))}
      </div>
    </section>
  );
}
