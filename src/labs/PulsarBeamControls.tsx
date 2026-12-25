import { useEffect, useRef, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import {
  ATLAS_VISUAL_BEAM_PROFILE,
  BEAM_MAP_SIZE,
  createBeamMap,
  PULSAR_BEAM_PROFILES,
  type PulsarBeamProfile,
} from "../features/neutron-stars/pulsarBeamProfiles";

export function PulsarBeamControls({ lab }: { lab: VisualLab | null }) {
  const [profile, setProfile] = useState<PulsarBeamProfile>(ATLAS_VISUAL_BEAM_PROFILE);
  const [playing, setPlaying] = useState(false);
  const mapRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    lab?.setPulsarBeamProfile(profile);
    const ctx = mapRef.current?.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(BEAM_MAP_SIZE, BEAM_MAP_SIZE);
    image.data.set(createBeamMap(profile));
    ctx.putImageData(image, 0, 0);
  }, [profile, lab]);
  useEffect(() => {
    if (lab) lab.setPulsarSpin(playing);
  }, [playing, lab]);

  return (
    <section className="visual-lab__tuning" aria-label="Pulsar beam comparison">
      <h3>Radio beam profile</h3>
      <div className="visual-lab__object-grid">
        {PULSAR_BEAM_PROFILES.map(({ id, name, note }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === profile}
            className={id === profile ? "is-active" : ""}
            onClick={() => setProfile(id)}
          >
            <span>{name}</span>
            <small>{note}</small>
          </button>
        ))}
      </div>
      <figure style={{ display: "flex", gap: "1rem", alignItems: "center", margin: "0.8rem 0" }}>
        <canvas
          ref={mapRef}
          width={BEAM_MAP_SIZE}
          height={BEAM_MAP_SIZE}
          role="img"
          aria-label={`Angular intensity of the ${profile} radio beam`}
        />
        <figcaption className="visual-lab__hint">
          Angular intensity around one magnetic pole. Brighter directions carry stronger emission.
        </figcaption>
      </figure>
      <div className="visual-lab__object-grid">
        <button type="button" onClick={() => lab?.setPulsarView("side")}>
          Side view
        </button>
        <button type="button" onClick={() => lab?.setPulsarView("pole")}>
          Look down the beam
        </button>
      </div>
      <label className="visual-lab__toggle">
        <input
          type="checkbox"
          checked={playing}
          onChange={(event) => setPlaying(event.target.checked)}
        />
        <span>Rotate pulsar</span>
      </label>
      <p className="visual-lab__hint">
        Drag to orbit · wheel to zoom. The three models share a 10° half-angle, colour and display
        period. The angular patterns are illustrative.{" "}
        <a
          href="https://academic.oup.com/mnras/article/380/4/1678/1063220"
          target="_blank"
          rel="noreferrer"
        >
          Radio beam models ↗
        </a>
      </p>
    </section>
  );
}
