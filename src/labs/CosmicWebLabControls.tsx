import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";

import type { CosmicWebLab } from "../engine/rendering/CosmicWebLab";
import {
  createSyntheticNearbyCosmicWebPack,
  type CosmicWebLayerMode,
  type CosmicWebRadialScale,
} from "../features/cosmology/nearbyCosmicWebVisual";
import {
  decodeTwoMrsBinaryPack,
  type TwoMrsBinaryPack,
} from "../features/cosmology/twoMrsBinaryPack";

const SYNTHETIC_PREVIEW = createSyntheticNearbyCosmicWebPack();
const BUNDLED_TWO_MRS_PACK_URL = "/assets/nearby-cosmic-web/nearby-cosmic-web.bin";

interface PackSummary {
  source: string;
  tracerCount: number;
  densityTileCount: number;
  missingCzCount: number;
  minimumCz: number | null;
  maximumCz: number | null;
}

interface CosmicWebLabControlsProps {
  lab: CosmicWebLab | null;
}

export function CosmicWebLabControls({ lab }: CosmicWebLabControlsProps) {
  const packRef = useRef<TwoMrsBinaryPack>(SYNTHETIC_PREVIEW);
  const [layerMode, setLayerMode] = useState<CosmicWebLayerMode>("tracers");
  const [radialScale, setRadialScale] = useState<CosmicWebRadialScale>("linear");
  const [maskVisible, setMaskVisible] = useState(true);
  const [pointScale, setPointScale] = useState(1);
  const [volumeKernelScale, setVolumeKernelScale] = useState(1.1);
  const [densityMinimumTileCount, setDensityMinimumTileCount] = useState(8);
  const [densityMaximumLinkDistance, setDensityMaximumLinkDistance] = useState(3.5);
  const [densityBranchThickness, setDensityBranchThickness] = useState(1);
  const [densityBranchCount, setDensityBranchCount] = useState(0);
  const [bundledPackLoading, setBundledPackLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [summary, setSummary] = useState<PackSummary>(() => summarizePack(SYNTHETIC_PREVIEW));

  const loadBundledPack = useCallback(async () => {
    if (!lab) return;
    setBundledPackLoading(true);
    setLoadError(null);
    try {
      const response = await fetch(BUNDLED_TWO_MRS_PACK_URL);
      if (!response.ok) throw new Error(`Bundled 2MRS pack returned HTTP ${response.status}`);
      const pack = decodeTwoMrsBinaryPack(await response.arrayBuffer());
      packRef.current = pack;
      lab.setPack(pack);
      setDensityBranchCount(lab.getDensityBranchCount());
      setSummary(summarizePack(pack, undefined, "NASA HEASARC 2MRS · bundled snapshot"));
    } catch (error) {
      packRef.current = SYNTHETIC_PREVIEW;
      lab.setPack(SYNTHETIC_PREVIEW);
      setSummary(summarizePack(SYNTHETIC_PREVIEW));
      setLoadError(error instanceof Error ? error.message : "Could not load bundled 2MRS pack");
    } finally {
      setBundledPackLoading(false);
    }
  }, [lab]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadBundledPack(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadBundledPack]);

  useEffect(() => {
    if (!lab) return;
    lab.setLayerMode(layerMode);
  }, [lab, layerMode]);

  useEffect(() => {
    if (!lab) return;
    lab.setRadialScale(radialScale);
    const branchCount = lab.getDensityBranchCount();
    const timeout = window.setTimeout(() => setDensityBranchCount(branchCount), 0);
    return () => window.clearTimeout(timeout);
  }, [lab, radialScale]);

  useEffect(() => {
    if (!lab) return;
    lab.setSurveyMaskVisible(maskVisible);
  }, [lab, maskVisible]);

  useEffect(() => {
    if (!lab) return;
    lab.setPointScale(pointScale);
  }, [lab, pointScale]);

  useEffect(() => {
    if (!lab) return;
    lab.setVolumeKernelScale(volumeKernelScale);
  }, [lab, volumeKernelScale]);

  useEffect(() => {
    if (!lab) return;
    const timeout = window.setTimeout(() => {
      setDensityBranchCount(
        lab.setDensityStructureOptions(densityMinimumTileCount, densityMaximumLinkDistance),
      );
    }, 80);
    return () => window.clearTimeout(timeout);
  }, [densityMaximumLinkDistance, densityMinimumTileCount, lab]);

  const loadPack = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoadError(null);
    try {
      const pack = decodeTwoMrsBinaryPack(await file.arrayBuffer());
      packRef.current = pack;
      lab?.setPack(pack);
      setDensityBranchCount(lab?.getDensityBranchCount() ?? 0);
      setSummary(summarizePack(pack, file.name));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not read the binary pack");
    } finally {
      event.target.value = "";
    }
  };

  const restoreSyntheticPreview = () => {
    packRef.current = SYNTHETIC_PREVIEW;
    lab?.setPack(SYNTHETIC_PREVIEW);
    setDensityBranchCount(lab?.getDensityBranchCount() ?? 0);
    setSummary(summarizePack(SYNTHETIC_PREVIEW));
    setLoadError(null);
  };

  return (
    <>
      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">L9 DATA · REDSHIFT-SPACE</p>
        <p className="visual-lab__cosmic-source">{summary.source}</p>
        <p className="visual-lab__hint">
          The public NASA HEASARC 2MRS snapshot loads automatically. A local{" "}
          <code>nearby-cosmic-web.bin</code> can override it for pipeline inspection.
        </p>
        <label className="visual-lab__cosmic-file">
          <span>Local binary pack</span>
          <input type="file" accept=".bin,application/octet-stream" onChange={loadPack} />
        </label>
        <button type="button" className="visual-lab__reset" onClick={restoreSyntheticPreview}>
          Use synthetic preview
        </button>
        <button
          type="button"
          className="visual-lab__reset"
          disabled={bundledPackLoading}
          onClick={() => void loadBundledPack()}
        >
          {bundledPackLoading ? "Loading bundled 2MRS…" : "Reload bundled 2MRS"}
        </button>
        {loadError ? (
          <p className="visual-lab__cosmic-error" role="alert">
            {loadError}
          </p>
        ) : null}
      </section>

      <section className="visual-lab__tuning visual-lab__cosmic-web">
        <p className="eyebrow">LAYERS + PROJECTION</p>
        <div className="visual-lab__cosmic-layers" aria-label="Visible L9 layers">
          {(
            [
              ["tracers", "Tracers"],
              ["auto", "Atlas LOD · experiment"],
              ["tracers-branches", "Tracers + branches · experiment"],
              ["branches", "Branches · experiment"],
              ["volume", "Adaptive density · experiment"],
              ["density", "Density points · debug"],
              ["both", "Tracers + cells · debug"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={layerMode === mode ? "is-active" : undefined}
              aria-pressed={layerMode === mode}
              onClick={() => setLayerMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="visual-lab__cosmic-select">
          <span>Radial scale</span>
          <select
            value={radialScale}
            onChange={(event) => setRadialScale(event.target.value as CosmicWebRadialScale)}
          >
            <option value="logarithmic">Logarithmic cz</option>
            <option value="linear">Linear cz</option>
          </select>
        </label>
        <label className="visual-lab__toggle">
          <input
            type="checkbox"
            checked={maskVisible}
            onChange={(event) => setMaskVisible(event.target.checked)}
          />
          <span>Zone of Avoidance boundary</span>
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
        <label>
          <span>Adaptive kernel</span>
          <output>{volumeKernelScale.toFixed(2)}×</output>
          <input
            type="range"
            min="0.4"
            max="2.5"
            step="0.05"
            value={volumeKernelScale}
            disabled={layerMode !== "volume" && layerMode !== "auto"}
            onInput={(event) => setVolumeKernelScale(Number(event.currentTarget.value))}
          />
        </label>
        <label>
          <span>Density floor</span>
          <output>{densityMinimumTileCount} galaxies / cell</output>
          <input
            type="range"
            min="2"
            max="16"
            step="1"
            value={densityMinimumTileCount}
            disabled={
              layerMode !== "auto" &&
              layerMode !== "volume" &&
              layerMode !== "branches" &&
              layerMode !== "tracers-branches"
            }
            onInput={(event) => setDensityMinimumTileCount(Number(event.currentTarget.value))}
          />
        </label>
        <label>
          <span>Branch reach</span>
          <output>{densityMaximumLinkDistance.toFixed(2)} scene units</output>
          <input
            type="range"
            min="0.5"
            max="6"
            step="0.25"
            value={densityMaximumLinkDistance}
            disabled={
              layerMode !== "auto" &&
              layerMode !== "volume" &&
              layerMode !== "branches" &&
              layerMode !== "tracers-branches"
            }
            onInput={(event) => setDensityMaximumLinkDistance(Number(event.currentTarget.value))}
          />
        </label>
        <label>
          <span>Branch thickness</span>
          <output>{densityBranchThickness.toFixed(2)}×</output>
          <input
            type="range"
            min="0.25"
            max="15"
            step="0.25"
            value={densityBranchThickness}
            disabled={
              layerMode !== "auto" && layerMode !== "branches" && layerMode !== "tracers-branches"
            }
            onInput={(event) => {
              const value = Number(event.currentTarget.value);
              setDensityBranchThickness(value);
              lab?.setDensityBranchThickness(value);
            }}
          />
        </label>
        <button type="button" className="visual-lab__reset" onClick={() => lab?.resetCamera()}>
          Reset camera
        </button>
        <p className="visual-lab__hint">Drag to orbit · wheel to zoom · right-drag to pan</p>
      </section>

      <section className="visual-lab__cosmic-summary" aria-live="polite">
        <p className="eyebrow">PACK SUMMARY</p>
        <dl>
          <div>
            <dt>Tracers</dt>
            <dd>{formatInteger(summary.tracerCount)}</dd>
          </div>
          <div>
            <dt>Density tiles</dt>
            <dd>{formatInteger(summary.densityTileCount)}</dd>
          </div>
          <div>
            <dt>Inferred branches</dt>
            <dd>{formatInteger(densityBranchCount)}</dd>
          </div>
          <div>
            <dt>Without cz</dt>
            <dd>{formatInteger(summary.missingCzCount)}</dd>
          </div>
          <div>
            <dt>cz range</dt>
            <dd>{formatCzRange(summary.minimumCz, summary.maximumCz)}</dd>
          </div>
        </dl>
        <p className="visual-lab__hint">
          Radius is observed barycentric <strong>cz</strong>, not distance in Mpc. Negative values
          are clamped to the observer; records without cz are excluded from the 3D layer. The orange
          line is survey coverage, not a physical structure. Adaptive density keeps only cells above
          the selected floor. Each transparent branch links a retained cell to its nearest
          equal-or-denser neighbour inside Branch reach: this is an inferred morphological scaffold,
          not a measured velocity flow or a physical boundary. Atlas LOD crossfades from that field
          at distance to individual tracers nearby.
        </p>
      </section>
    </>
  );
}

function summarizePack(
  pack: TwoMrsBinaryPack,
  fileName?: string,
  sourceLabel?: string,
): PackSummary {
  return {
    source: sourceLabel ?? (fileName ? `Local 2MRS pack · ${fileName}` : "Synthetic preview"),
    tracerCount: pack.header.tracerCount,
    densityTileCount: pack.header.densityTileCount,
    missingCzCount: pack.header.tracersWithoutCz,
    minimumCz: pack.header.minimumCzKmPerSecond,
    maximumCz: pack.header.maximumCzKmPerSecond,
  };
}

function formatInteger(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatCzRange(minimum: number | null, maximum: number | null) {
  if (minimum === null || maximum === null) return "no data";
  return `${formatInteger(minimum)}…${formatInteger(maximum)} km/s`;
}
