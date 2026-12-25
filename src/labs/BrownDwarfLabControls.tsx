import { useEffect, useState } from "react";
import type { VisualLab } from "../engine/rendering/VisualLab";
import {
  BROWN_DWARF_LAB_ASSET,
  DEFAULT_BROWN_DWARF_LAB_SETTINGS,
  type BrownDwarfLabSettings,
} from "./brownDwarfLabCatalog";

export function BrownDwarfLabControls({ lab }: { lab: VisualLab | null }) {
  const [settings, setSettings] = useState<BrownDwarfLabSettings>({
    ...DEFAULT_BROWN_DWARF_LAB_SETTINGS,
  });
  useEffect(() => {
    lab?.setBrownDwarfPreview(settings);
  }, [lab, settings]);
  const colors = [
    ["darkColor", "Dark bands"],
    ["bandColor", "Cloud bands"],
    ["wispColor", "Scarlet wisps"],
  ] as const;
  const sliders = [
    ["wispStrength", "Wisp strength"],
    ["emission", "Self emission"],
  ] as const;
  return (
    <section className="visual-lab__tuning" aria-label="Brown dwarf appearance">
      <p className="eyebrow">ILLUSTRATIVE ATMOSPHERE STUDY</p>
      <p className="visual-lab__hint">
        Four equal-size previews. Colours and glow are artistic; the wisps suggest cloud structure,
        not magma or an observed surface map. Controls affect the two warm studies. The cold Y study
        has no emission.
      </p>
      {colors.map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            aria-label={label}
            type="color"
            value={settings[key]}
            onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
          />
        </label>
      ))}
      {sliders.map(([key, label]) => (
        <label key={key}>
          {label} · {Math.round(settings[key] * 100)}%
          <input
            aria-label={label}
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={settings[key]}
            onChange={(e) => setSettings((s) => ({ ...s, [key]: Number(e.target.value) }))}
          />
        </label>
      ))}
      <button type="button" onClick={() => setSettings({ ...DEFAULT_BROWN_DWARF_LAB_SETTINGS })}>
        Reset dwarf palette
      </button>
      <p className="visual-lab__hint">
        Auto rotation also enables slow atmospheric drift. External light remains available for
        inspection. Atlas uses the approved scarlet factory palette; these controls are Lab-only.
      </p>
      <a href={BROWN_DWARF_LAB_ASSET.sourceUrl} target="_blank" rel="noreferrer">
        Screaming Brain Studios · Gaseous 05 · CC0 ↗
      </a>
    </section>
  );
}
