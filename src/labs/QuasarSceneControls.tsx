import { useEffect, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import { QUASAR_HOST } from "../features/extragalactic/quasarHost";

export function QuasarSceneControls({ lab }: { lab: VisualLab | null }) {
  const [tilt, setTilt] = useState(0);
  useEffect(() => {
    lab?.setQuasarJetTilt(tilt);
  }, [lab, tilt]);
  return (
    <section className="visual-lab__tuning" aria-label="Quasar approach">
      <p className="eyebrow">3C 273 · z = {QUASAR_HOST.redshift}</p>
      <div className="visual-lab__cosmic-layers">
        <button type="button" onClick={() => lab?.setQuasarView("engine")}>
          Accretion disk
        </button>
        <button type="button" onClick={() => lab?.setQuasarView("observer")}>
          Earth direction
        </button>
        <button type="button" onClick={() => lab?.setQuasarView("oblique")}>
          Oblique view
        </button>
        <button type="button" onClick={() => lab?.setQuasarView("approach")}>
          Approach nucleus
        </button>
      </div>
      <p className="visual-lab__hint">Drag to orbit · scroll to approach · right-drag to pan.</p>
      <p className="visual-lab__hint">
        The model places the inner jet 6° from the Earth line of sight. The close-up uses an oblique camera. The flight compresses
        the distance between galaxy and nuclear scales. The dark opening marks the inner edge of
        the modelled emission. <a href="/lab/solar?visit=3c-273">Visit the host galaxy in Talk to Stars ↗</a>
      </p>
      <label>
        <span>Outer jet tilt toward Earth · model</span>
        <output>{tilt}°</output>
        <input
          type="range"
          min="0"
          max="45"
          step="1"
          value={tilt}
          onChange={(event) => setTilt(Number(event.target.value))}
          aria-label="Assumed jet tilt toward Earth"
        />
      </label>
      <p className="visual-lab__hint">
        The bright optical jet spans 12″–22″ southwest of the nucleus at position angle 222°. At 0°
        it lies in the sky plane. Tilting explores possible depths while keeping the projected
        offsets fixed. The glow, knot brightness and host depth are illustrative.
      </p>
      <div className="source-links visual-lab__hint">
        {QUASAR_HOST.sources.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
            {source.label} ↗
          </a>
        ))}
      </div>
    </section>
  );
}
