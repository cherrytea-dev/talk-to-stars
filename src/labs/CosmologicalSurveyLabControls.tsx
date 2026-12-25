import { useEffect, useState } from "react";

import type {
  CosmologicalSurveyLab,
  CosmologicalSurveyLabCameraPreset,
  CosmologicalSurveyLabVariant,
} from "../engine/rendering/CosmologicalSurveyLab";
import type { CosmologicalSurveyDisplayMode } from "../engine/rendering/CosmologicalSurveyLayer";
import type { DesiEdrTracerKind } from "../features/cosmology/desiEdrBinaryPack";

interface CosmologicalSurveyLabControlsProps {
  lab: CosmologicalSurveyLab | null;
}

const TRACERS: readonly { id: DesiEdrTracerKind; label: string }[] = [
  { id: "QSO", label: "Quasars" },
  { id: "ELG", label: "Emission-line galaxies" },
  { id: "LRG", label: "Luminous red galaxies" },
  { id: "BGS", label: "Bright galaxies" },
];

const VISUAL_VARIANTS: readonly {
  id: CosmologicalSurveyLabVariant;
  label: string;
  status: string;
  explanation: string;
}[] = [
  {
    id: "volume",
    label: "Full volume",
    status: "Atlas baseline",
    explanation:
      "All statistical particles. This proves continuity and epoch fading, but line-of-sight overlap reads as broad clouds rather than a web.",
  },
  {
    id: "ridges",
    label: "Density ridges",
    status: "Threshold study",
    explanation:
      "Only the existing filament and node density classes. It reveals what the current 84-mode field actually contains without inventing graph edges.",
  },
  {
    id: "slice",
    label: "Thin slice",
    status: "Diagnostic view",
    explanation:
      "A narrow slab through the same 3D field. Slices reduce projection clutter and are useful for judging whether a real connected network exists.",
  },
  {
    id: "morphology",
    label: "Multiscale web",
    status: "Proposed direction",
    explanation:
      "A deterministic Voronoi-kinematic morphology prototype with void walls, filaments and nodes at two scales. It is a topology study, not an N-body simulation.",
  },
  {
    id: "hybrid",
    label: "Survey-matched web",
    status: "Hybrid proposal",
    explanation:
      "The multiscale geometry keeps its own full-volume radii while tracer classes follow DESI's empirical mix by radial rank. Inside each DESI rosette, synthetic points are removed and exact Scientific catalogue positions take over.",
  },
  {
    id: "hybrid-color",
    label: "Chromatic web",
    status: "Alternative proposal",
    explanation:
      "The same survey-matched geometry and exact DESI replacements, with tracer class encoded by hue. Walls remain faint, filaments brighter and nodes strongest so colour does not erase the web morphology.",
  },
  {
    id: "hybrid-gradient",
    label: "Radial DESI gradient",
    status: "Selection-weighted alternative",
    explanation:
      "The same web geometry uses a smooth radial colour derived from the observed BGS/LRG/ELG/QSO fractions in DESI. It visualises the survey's changing tracer mix, not the physical mean colour or an all-sky population measurement.",
  },
];

export function CosmologicalSurveyLabControls({ lab }: CosmologicalSurveyLabControlsProps) {
  const quasarPreset = new URLSearchParams(window.location.search).get("tracer") === "QSO";
  const [mode, setMode] = useState<CosmologicalSurveyDisplayMode>(
    quasarPreset ? "scientific" : "visual",
  );
  const [visualVariant, setVisualVariant] = useState<CosmologicalSurveyLabVariant>("hybrid");
  const [cameraPreset, setCameraPreset] = useState<CosmologicalSurveyLabCameraPreset>("overview");
  const [modelVisible, setModelVisible] = useState(!quasarPreset);
  const [observedVisible, setObservedVisible] = useState(quasarPreset);
  const [tracerVisibility, setTracerVisibility] = useState<Record<DesiEdrTracerKind, boolean>>({
    QSO: true,
    ELG: !quasarPreset,
    LRG: !quasarPreset,
    BGS: !quasarPreset,
  });
  const [shellsVisible, setShellsVisible] = useState(false);
  const [footprintVisible, setFootprintVisible] = useState(false);
  const [pointScale, setPointScale] = useState(1);
  const manifest = lab?.getManifest();
  const webManifest = lab?.getWebManifest();
  const loadState = lab?.getLoadState();

  useEffect(() => {
    if (!lab) return;
    lab.setMode(mode);
    lab.setVisualVariant(visualVariant);
    lab.setCameraPreset(cameraPreset);
    lab.setModelVisible(modelVisible);
    lab.setObservedVisible(observedVisible);
    for (const [tracer, visible] of Object.entries(tracerVisibility)) {
      lab.setTracerVisible(tracer as DesiEdrTracerKind, visible);
    }
    lab.setShellsVisible(shellsVisible);
    lab.setFootprintVisible(footprintVisible);
    lab.setPointScale(pointScale);
  }, [
    footprintVisible,
    lab,
    mode,
    modelVisible,
    observedVisible,
    pointScale,
    shellsVisible,
    tracerVisibility,
    visualVariant,
    cameraPreset,
  ]);

  const activeVariant = VISUAL_VARIANTS.find(({ id }) => id === visualVariant)!;
  const usesSurveyMatchedFootprint =
    visualVariant === "hybrid" ||
    visualVariant === "hybrid-color" ||
    visualVariant === "hybrid-gradient";
  const hasDiscreteSyntheticTracers =
    visualVariant === "hybrid" || visualVariant === "hybrid-color";

  return (
    <>
      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">L10 · EVOLVING COSMIC WEB</p>
        <a className="visual-lab-launch" href="/lab/quasars">
          Explore DESI quasar fields ↗
        </a>
        <div className="visual-lab__cosmic-layers" role="group" aria-label="L10 display mode">
          <button
            type="button"
            className={mode === "visual" ? "is-active" : undefined}
            onClick={() => {
              setMode("visual");
              setModelVisible(true);
              setObservedVisible(false);
              setShellsVisible(false);
              setFootprintVisible(false);
            }}
          >
            Visual
          </button>
          <button
            type="button"
            className={mode === "scientific" ? "is-active" : undefined}
            onClick={() => {
              setMode("scientific");
              setModelVisible(false);
              setObservedVisible(true);
              setShellsVisible(true);
              setFootprintVisible(true);
            }}
          >
            Scientific
          </button>
        </div>
        <p className="visual-lab__cosmic-source">
          {mode === "visual"
            ? `${activeVariant.label} · ${activeVariant.status}`
            : (manifest?.source.catalogue ?? "DESI EDR Visualization and Outreach VAC")}
        </p>
        <p className="visual-lab__hint">
          {loadState?.status === "ready"
            ? `${loadState.modelPointCount.toLocaleString()} baseline · ${lab?.getMorphologySampleCount().toLocaleString() ?? "…"} morphology · ${lab?.getHybridSampleCount().toLocaleString() ?? "…"} synthetic tracers · ${loadState.displayTracerCount.toLocaleString()} observed DESI.`
            : "Loading the bundled evolving-web model and checksum-verified DESI snapshot…"}
        </p>
        <p className="visual-lab__hint">
          {mode === "visual"
            ? activeVariant.explanation
            : "DESI tracers preserve catalogue comoving distance. Colour encodes target class; shells pair redshift with model-derived lookback time. The cones show observed coverage, not an all-sky reconstruction."}
        </p>
      </section>

      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">VISUAL VARIANTS · COMPARE</p>
        <div className="visual-lab__cosmic-layers" role="group" aria-label="L10 visual variant">
          {VISUAL_VARIANTS.map((variant) => (
            <button
              key={variant.id}
              type="button"
              className={visualVariant === variant.id ? "is-active" : undefined}
              onClick={() => {
                setMode("visual");
                setModelVisible(true);
                setObservedVisible(false);
                setShellsVisible(false);
                setFootprintVisible(false);
                setVisualVariant(variant.id);
              }}
            >
              {variant.label}
            </button>
          ))}
        </div>
        <p className="visual-lab__hint">
          These are alternative readings or prototypes, not observational datasets. Only DESI is
          catalogued. All survey-matched alternatives reserve the observed rosettes for exact
          catalogue points and use synthetic inference everywhere else.
        </p>
      </section>

      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">MODEL + OBSERVATIONS</p>
        <label className="visual-lab__toggle">
          <input
            type="checkbox"
            checked={modelVisible}
            onChange={(event) => setModelVisible(event.target.checked)}
          />
          <span>Active model · {activeVariant.label}</span>
        </label>
        <label className="visual-lab__toggle">
          <input
            type="checkbox"
            checked={observedVisible}
            onChange={(event) => setObservedVisible(event.target.checked)}
          />
          <span>Full observed DESI overlay</span>
        </label>
        {TRACERS.map(({ id, label }) => (
          <label key={id} className="visual-lab__toggle">
            <input
              type="checkbox"
              checked={(observedVisible || hasDiscreteSyntheticTracers) && tracerVisibility[id]}
              disabled={!observedVisible && !hasDiscreteSyntheticTracers}
              onChange={(event) =>
                setTracerVisibility((current) => ({ ...current, [id]: event.target.checked }))
              }
            />
            <span>
              {label} · {manifest?.summary.displayCounts[id].toLocaleString() ?? "…"}
            </span>
          </label>
        ))}
        <label className="visual-lab__toggle">
          <input
            type="checkbox"
            checked={observedVisible && shellsVisible}
            disabled={!observedVisible}
            onChange={(event) => setShellsVisible(event.target.checked)}
          />
          <span>Redshift / lookback shells</span>
        </label>
        <label className="visual-lab__toggle">
          <input
            type="checkbox"
            checked={(observedVisible || usesSurveyMatchedFootprint) && footprintVisible}
            disabled={!observedVisible && !usesSurveyMatchedFootprint}
            onChange={(event) => setFootprintVisible(event.target.checked)}
          />
          <span>DESI rosette coverage</span>
        </label>
        <label>
          <span>Point size</span>
          <output>{pointScale.toFixed(1)}×</output>
          <input
            type="range"
            min="0.5"
            max="4"
            step="0.25"
            value={pointScale}
            onInput={(event) => setPointScale(Number(event.currentTarget.value))}
          />
        </label>
        <div className="visual-lab__cosmic-layers" role="group" aria-label="L10 camera preset">
          <button
            type="button"
            className={cameraPreset === "overview" ? "is-active" : undefined}
            onClick={() => setCameraPreset("overview")}
          >
            Outside overview
          </button>
          <button
            type="button"
            className={cameraPreset === "inside" ? "is-active" : undefined}
            onClick={() => setCameraPreset("inside")}
          >
            Inside flight
          </button>
        </div>
        <button type="button" className="visual-lab__reset" onClick={() => lab?.resetCamera()}>
          Reset current view
        </button>
        <p className="visual-lab__hint">Drag to orbit · wheel to zoom · right-drag to pan</p>
      </section>

      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">PROVENANCE + LIMITS</p>
        <p className="visual-lab__hint">
          The production baseline is{" "}
          {webManifest?.scientificStatus ?? "an approximate hybrid model"} Its transition bridge
          uses {webManifest?.boundaryBridge.source ?? "2MRS"} and disappears at full L10. Density
          ridges and the slice are derived views of that same pack. The multiscale Voronoi model is
          only a morphology prototype. The discrete survey-matched renderings apply DESI's empirical
          class mix by radial rank; the radial-gradient alternative instead averages and smooths the
          observed class fractions by comoving radius. All three preserve the same web geometry
          without treating the survey selection function as physical density or inferring real
          locations of unobserved galaxies. Within the protected rosettes,
          {` ${lab?.getHybridFootprintExclusionCount().toLocaleString() ?? "…"} `}
          synthetic samples are replaced by an equally sized exact-coordinate subset of DESI EDR VAC
          v{manifest?.source.version ?? "1.0"}. The full catalogue remains a separate overlay and
          the Scientific view. The VAC is CC BY 4.0 and has no clustering-complete random catalogue.
        </p>
        <div className="source-links visual-lab__hint">
          <a
            href="https://data.desi.lbl.gov/doc/releases/edr/vac/epoviz/"
            target="_blank"
            rel="noreferrer"
          >
            DESI EDR VAC documentation ↗
          </a>
          <a href="/assets/cosmological-survey/ATTRIBUTION.md" target="_blank" rel="noreferrer">
            Bundled snapshot attribution ↗
          </a>
          <a href="https://arxiv.org/abs/1209.2043" target="_blank" rel="noreferrer">
            NEXUS multiscale morphology ↗
          </a>
          <a href="https://arxiv.org/abs/1401.7866" target="_blank" rel="noreferrer">
            Voronoi test model and web evolution ↗
          </a>
        </div>
      </section>
    </>
  );
}
