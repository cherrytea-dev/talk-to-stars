import { useEffect, useRef, useState } from "react";

import type {
  MercuryImpactPlayback,
  MercuryImpactView,
} from "../engine/rendering/MercuryImpactLab";
import type { ImpactDensityStatus } from "../engine/rendering/mercuryImpactDensityMesh";
import type { ImpactRadiusComparison } from "../engine/rendering/mercuryImpactEvolutionScene";
import { DEBRIS_FLIGHT_HOURS } from "../features/solar/mercuryImpactDebrisFlight";
import {
  MERCURY_IMPACT_PHASES,
  MERCURY_IMPACT_REFERENCE,
} from "../engine/rendering/mercuryImpactModel";
import {
  impactFilmShot,
  impactTimeline,
  impactTimelineAtEvolution,
  impactTimelineAtSolver,
  MERCURY_EVOLUTION_PHASES,
} from "../features/solar/mercuryImpactEvolution";
import {
  IMPACT_FATES,
  IMPACT_MATERIALS,
  LAYERED_IMPACT_MATERIALS,
  impactMaterialIsCrust,
  impactMaterialIsIron,
  loadMercuryDeepRun,
  loadMercuryImpactRun,
  loadMercuryLayeredRun,
  loadMercuryMergerRun,
  loadMercurySizeTrial,
  mercuryImpactReplayProgress,
  mercuryImpactReplayHours,
  reassemblyInterval,
  type ImpactParticleDisplay,
  type ImpactParticleFocus,
  type MercuryImpactRun,
} from "../features/solar/mercuryImpactPhysics";
import "./mercuryImpactStudy.css";

type ImpactStudyMode = "layered" | "reconstruction" | "physics" | "merger";
type LayeredImpactRun = "compare" | "deep" | "size" | "reference";

const STUDY_MODES = {
  layered: "Three-layer SPH",
  reconstruction: "Reconstruction",
  physics: "Physics run",
  merger: "Merger test",
} as const;

const RUN_LOADERS = {
  reference: loadMercuryLayeredRun,
  size: loadMercurySizeTrial,
  deep: loadMercuryDeepRun,
  physics: loadMercuryImpactRun,
  merger: loadMercuryMergerRun,
};

export function useMercuryImpactStudy(active: boolean) {
  const [mode, setMode] = useState<ImpactStudyMode>(() => {
    const requested = new URLSearchParams(window.location.search).get("mode");
    return requested === "physics" || requested === "merger" || requested === "reconstruction"
      ? requested
      : "layered";
  });
  const [layeredRun, setLayeredRun] = useState<LayeredImpactRun>(() => {
    const requested = new URLSearchParams(window.location.search).get("run");
    return requested === "deep" || requested === "reference" || requested === "compare"
      ? requested
      : "size";
  });
  const [runs, setRuns] = useState<Partial<Record<keyof typeof RUN_LOADERS, MercuryImpactRun>>>({});
  const [error, setError] = useState(false);
  const physical = mode !== "reconstruction";
  const comparing = mode === "layered" && layeredRun === "compare";
  const runKey = mode === "layered" ? (layeredRun === "compare" ? "deep" : layeredRun) : mode;
  const run = runKey === "reconstruction" ? null : (runs[runKey] ?? null);
  const previous = comparing ? runs.size ?? null : null;
  const primaryPending = runKey !== "reconstruction" && !run ? runKey : undefined;
  const previousPending = comparing && !previous;

  useEffect(() => {
    if (!active || error || (!primaryPending && !previousPending)) return;
    const controller = new AbortController();
    const keys = [
      ...(primaryPending ? [primaryPending] : []),
      ...(previousPending ? (["size"] as const) : []),
    ];
    void Promise.all(keys.map(async (key) => [key, await RUN_LOADERS[key](controller.signal)] as const))
      .then((loaded) => {
        if (!controller.signal.aborted) setRuns((cached) => ({ ...cached, ...Object.fromEntries(loaded) }));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [active, primaryPending, previousPending, error]);

  return {
    physical,
    mode,
    layeredRun,
    comparing,
    run,
    previous,
    error,
    selectMode: (next: ImpactStudyMode) => {
      setError(false);
      setMode(next);
    },
    selectTrial: (next: LayeredImpactRun) => {
      setError(false);
      setLayeredRun(next);
    },
  };
}

type MercuryImpactStudyState = ReturnType<typeof useMercuryImpactStudy>;

function shareComparisonScale(primary: MercuryImpactPlayback, previous: MercuryImpactPlayback) {
  const scale = Math.max(primary.getFittedScale(), previous.getFittedScale());
  primary.setComparisonScale(scale);
  previous.setComparisonScale(scale);
}

function comparisonRadiiLabel(radii: ImpactRadiusComparison[]) {
  return radii.map(({ name, computedKm }) =>
    `${name} ${Math.round(computedKm).toLocaleString("en-US")} km`,
  ).join(" · ");
}

export function MercuryImpactStudy({
  onStatusChange,
  comparison,
}: {
  comparison: MercuryImpactStudyState;
  onStatusChange: (status: "loading" | "ready" | "error") => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const previousHostRef = useRef<HTMLDivElement>(null);
  const previousPlayback = useRef<MercuryImpactPlayback | null>(null);
  const currentProgress = useRef(0);
  const firstEpoch = useRef(new URLSearchParams(window.location.search).get("epoch"));
  const [readyScene, setReadyScene] = useState<MercuryImpactPlayback | null>(null);
  const [previousScene, setPreviousScene] = useState<MercuryImpactPlayback | null>(null);
  const [previousSceneError, setPreviousSceneError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<MercuryImpactView>("reference");
  const [display, setDisplay] = useState<ImpactParticleDisplay>(() => {
    const params = new URLSearchParams(window.location.search);
    return comparison.mode === "layered" ||
      comparison.mode === "merger" ||
      params.get("surface") === "density"
      ? "density"
      : "surface";
  });
  const [densityStatus, setDensityStatus] = useState<ImpactDensityStatus>("idle");
  const [radiusComparison, setRadiusComparison] = useState<ImpactRadiusComparison[]>([]);
  const [previousRadii, setPreviousRadii] = useState<ImpactRadiusComparison[]>([]);
  const [focus, setFocus] = useState<ImpactParticleFocus>(() => {
    const requested = new URLSearchParams(window.location.search).get("follow");
    return requested === "venus" ? "largest" : requested === "mercury" ? "second" : "all";
  });
  const { mode, physical, run, error, comparing, previous } = comparison;
  const merger = mode === "merger";
  const layered = mode === "layered";
  const materials = layered
    ? LAYERED_IMPACT_MATERIALS
    : merger
      ? MERGER_MATERIALS
      : IMPACT_MATERIALS;
  const data = physical ? run : null;
  const playbackReady =
    readyScene !== null && (!physical || data !== null) &&
    (!comparing || (previous !== null && previousScene !== null));
  const timeline = data ? impactTimeline(data, progress) : { solver: progress, evolution: 0 };
  const evolving = timeline.evolution > 0;
  const shot = impactFilmShot(timeline.evolution);
  const present = shot.observations > 0.5;
  const epoch = present
    ? "Compare today"
    : shot.kind === "debris"
      ? "Debris flight"
      : shot.cooling >= 0.49
        ? "Crust & clouds"
        : "Cooling";

  useEffect(() => {
    if (!readyScene) return;
    readyScene.setPhysicalRun(data);
    if (data && data.metadata.version >= 4 && firstEpoch.current) {
      const phase = MERCURY_EVOLUTION_PHASES.find(({ query }) => query === firstEpoch.current);
      if (phase) readyScene.seek(impactTimelineAtEvolution(phase.value));
      firstEpoch.current = null;
    }
  }, [data, readyScene]);

  useEffect(() => {
    if (!comparing) return;
    const host = previousHostRef.current!;
    let activeScene: MercuryImpactPlayback | undefined;
    let cancelled = false;
    void import("../engine/rendering/MercuryImpactLab")
      .then(({ MercuryImpactLab }) => {
        if (cancelled) return;
        activeScene = new MercuryImpactLab(host, () => {}, () => {}, setPreviousRadii);
        setPreviousScene(activeScene);
      })
      .catch(() => {
        if (!cancelled) setPreviousSceneError(true);
      });
    return () => {
      cancelled = true;
      activeScene?.dispose();
      setPreviousScene(null);
      setPreviousSceneError(false);
      setPreviousRadii([]);
    };
  }, [comparing]);

  useEffect(() => {
    if (!comparing || !previousScene || !previous) {
      readyScene?.setComparisonScale();
      return;
    }
    previousScene.setPhysicalRun(previous);
    previousScene.seek(currentProgress.current);
    previousPlayback.current = previousScene;
    if (readyScene) shareComparisonScale(readyScene, previousScene);
    return () => {
      previousPlayback.current = null;
    };
  }, [comparing, previous, previousScene, readyScene]);

  useEffect(() => {
    if (data) readyScene?.setParticleView(display, focus);
    if (comparing && previous && previousScene) {
      previousScene.setParticleView(display, focus);
      if (readyScene) shareComparisonScale(readyScene, previousScene);
    }
  }, [comparing, data, display, focus, previous, previousScene, readyScene]);

  useEffect(() => {
    if (comparing) previousScene?.setView(view);
  }, [comparing, previousScene, view]);

  useEffect(() => {
    const host = hostRef.current!;
    let cancelled = false;
    let activeScene: MercuryImpactPlayback | null = null;
    onStatusChange("loading");

    const reportProgress = (position: number, elapsed: number) => {
      currentProgress.current = position;
      const follower = previousPlayback.current;
      if (follower) {
        follower.seek(position, elapsed, true);
        if (activeScene) shareComparisonScale(activeScene, follower);
      }
      setProgress(position);
      if (position === 1) setPlaying(false);
    };
    const start = async () => {
      const { MercuryImpactLab } = await import("../engine/rendering/MercuryImpactLab");
      if (cancelled) return null;
      return new MercuryImpactLab(host, reportProgress, setDensityStatus, setRadiusComparison);
    };
    void Promise.resolve()
      .then(() => (cancelled ? null : start()))
      .then((scene) => {
        if (!scene) return;
        if (cancelled) {
          scene.dispose();
          return;
        }
        activeScene = scene;
        setPlaying(false);
        setReadyScene(scene);
        onStatusChange("ready");
      })
      .catch(() => {
        if (!cancelled) onStatusChange("error");
      });

    return () => {
      cancelled = true;
      activeScene?.dispose();
    };
  }, [onStatusChange]);

  const seek = (position: number) => {
    readyScene?.setPlaying(false);
    setPlaying(false);
    readyScene?.seek(position);
  };

  const togglePlayback = () => {
    readyScene?.setPlaying(!playing);
    setPlaying(!playing);
  };

  const changeView = (nextView: MercuryImpactView) => {
    readyScene?.setView(nextView);
    setView(nextView);
  };

  const selectMode = (next: ImpactStudyMode) => {
    if (mode === next && !error) return;
    setPlaying(false);
    setDisplay(
      next === "layered" || next === "merger" || display === "density" ? "density" : "surface",
    );
    setFocus("all");
    readyScene?.setPlaying(false);
    comparison.selectMode(next);
  };

  const numericalPhases = data
    ? [
        { label: "Approach", progress: 0 },
        { label: "Contact", progress: mercuryImpactReplayProgress(data, 0) },
        ...(layered
          ? [0.12, 0.48, 3.68, data.metadata.timeEndHours].map((time) => ({
              label: `+${time} h`,
              progress: mercuryImpactReplayProgress(data, time),
            }))
          : merger
            ? [0.3, 1, 3, 8].map((time) => ({
                label: `+${time} h`,
                progress: mercuryImpactReplayProgress(data, time),
              }))
            : [
                { label: "+1 hour", progress: mercuryImpactReplayProgress(data, 1) },
                { label: "+6 h · Reassembly", progress: mercuryImpactReplayProgress(data, 6) },
                { label: "+1 day", progress: mercuryImpactReplayProgress(data, 24), compare: true },
                { label: "+7 days", progress: 1, compare: true },
              ]),
      ].map((phase) => ({ ...phase, progress: impactTimelineAtSolver(data, phase.progress) }))
    : [];
  const phases = physical ? numericalPhases : MERCURY_IMPACT_PHASES;
  const hours = data ? mercuryImpactReplayHours(data, timeline.solver) : 0;
  const snapshots = data?.metadata.snapshotHours;
  const nextSnapshot = snapshots?.findIndex((time) => time >= hours - 1e-9) ?? -1;
  const atSnapshot =
    snapshots && nextSnapshot >= 0 && Math.abs(snapshots[nextSnapshot] - hours) <= 1e-9;
  const previousFrame = nextSnapshot < 0 && snapshots ? snapshots.length - 1 : nextSnapshot - 1;
  const nextFrame = atSnapshot ? nextSnapshot + 1 : nextSnapshot;
  const seekFrame = (index: number) => {
    if (data && snapshots && index >= 0 && index < snapshots.length) {
      seek(impactTimelineAtSolver(data, mercuryImpactReplayProgress(data, snapshots[index])));
    }
  };
  const comparingRemnants = data && hours > data.metadata.timeEndHours && focus === "compare";
  const following = focus === "largest" ? 0 : focus === "second" ? 1 : -1;
  const late =
    data?.reassembly && hours > data.metadata.timeEndHours
      ? reassemblyInterval(data.reassembly, hours)
      : null;
  const localMass =
    late && following >= 0
      ? late.before.massEarthByFateAndMaterial[following].reduce(
          (sum, mass, material) =>
            sum +
            mass +
            (late.after.massEarthByFateAndMaterial[following][material] - mass) * late.fraction,
          0,
        )
      : null;
  const surfaceCaption =
    hours < 0
      ? "Approach · rock and metal"
      : !late
        ? "Collision · glow from shock heating"
        : hours < 24
          ? "Reassembly · returning fragments"
          : "Cooling view · fading surface glow";
  const timeLabel = evolving
    ? shot.kind === "debris"
      ? `+${(hours + shot.debris * DEBRIS_FLIGHT_HOURS).toFixed(2)} h`
      : epoch
    : data
      ? hours >= 24
        ? `+${(hours / 24).toFixed(2)} d`
        : `${hours < 0 ? "−" : "+"}${Math.abs(hours).toFixed(snapshots && hours <= 0.48 ? 3 : 2)} h`
      : `${Math.round(progress * 100)}%`;

  return (
    <div
      className={`visual-lab__canvas mercury-impact${physical ? " mercury-impact--physics" : ""}`}
    >
      <div className={`mercury-impact__stage${comparing ? " mercury-impact__stage--paired" : ""}`}>
        {comparing && (
          <div className="mercury-impact__viewport" key="previous">
            <div ref={previousHostRef} className="mercury-impact__render" role="img"
              aria-label="Previous size trial viewport" />
            <span className="mercury-impact__viewport-label">
              Previous size trial {previous && `· ${previous.metadata.frameCount} frames`}
              {present && previousRadii.length > 0 && <small>{comparisonRadiiLabel(previousRadii)}</small>}
            </span>
          </div>
        )}
        <div className="mercury-impact__viewport" key="primary">
          <div ref={hostRef} className="mercury-impact__render" role="img"
            aria-label={
              comparing
                ? "High-resolution SPH viewport"
                : evolving
                  ? shot.kind === "debris"
                    ? "Ballistic trajectories of the ejected material"
                    : "Cooling remnants and their comparison with observed planet sizes"
                  : data
                    ? "Computed positions of iron and silicate particles"
                    : "3D reconstruction of proto-Mercury grazing a Venus-mass protoplanet"
            } />
          {comparing && (
            <span className="mercury-impact__viewport-label">
              High-resolution SPH {data && `· ${data.metadata.frameCount} frames`}
              {present && radiusComparison.length > 0 && <small>{comparisonRadiiLabel(radiusComparison)}</small>}
            </span>
          )}
        </div>
      </div>
      <section className="mercury-impact__controls glass-panel" aria-label="Collision playback">
        {
          <div className="mercury-impact__controls-row mercury-impact__mode-row">
            {
              <div className="mercury-impact__views" role="group" aria-label="Collision model">
                {(Object.keys(STUDY_MODES) as ImpactStudyMode[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => selectMode(value)}
                  >
                    {STUDY_MODES[value]}
                  </button>
                ))}
              </div>
            }
            {physical && data && (
              <div
                className="mercury-impact__views mercury-impact__layers"
                role="group"
                aria-label="Particle display"
                inert={evolving}
              >
                {!merger && !layered && (
                  <button
                    type="button"
                    disabled={!playbackReady}
                    aria-pressed={display === "surface"}
                    onClick={() => setDisplay("surface")}
                  >
                    Surfaces
                  </button>
                )}
                <button
                  type="button"
                  disabled={!playbackReady}
                  aria-pressed={display === "density"}
                  onClick={() => setDisplay("density")}
                >
                  Density mesh
                </button>
                <button
                  type="button"
                  disabled={!playbackReady}
                  aria-pressed={display === "material"}
                  onClick={() => setDisplay("material")}
                >
                  {layered ? "All layers" : "All material"}
                </button>
                <button
                  type="button"
                  disabled={!playbackReady}
                  aria-pressed={display === "iron"}
                  onClick={() => setDisplay("iron")}
                >
                  Iron cores
                </button>
                {layered && (
                  <button
                    type="button"
                    disabled={!playbackReady}
                    aria-pressed={display === "crust"}
                    onClick={() => setDisplay("crust")}
                  >
                    Crust
                  </button>
                )}
                <button
                  type="button"
                  disabled={!playbackReady}
                  aria-pressed={display === "fate"}
                  onClick={() => setDisplay("fate")}
                >
                  Final fate
                </button>
              </div>
            )}
            {physical && (!data || (comparing && !playbackReady)) && (
              <span role={error || previousSceneError ? "alert" : "status"}>
                {previousSceneError
                  ? "Could not open the second viewport."
                  : error ? "Could not load the computed frames." : "Loading computed frames…"}
              </span>
            )}
          </div>
        }
        {evolving ? (
          <p className="mercury-impact__comparison">
            {present
              ? "Dashed circles show observed radii at the same scale"
              : shot.kind === "debris"
                ? `Ballistic continuation · following ${focus === "largest" ? "Venus" : "proto-Mercury"}`
                : "Illustrative cooling · remnant volumes held constant"}
            {shot.kind === "cooling" && radiusComparison.length > 0 && (
              <span className="mercury-impact__radii">
                <span>Model / observed</span>
                {radiusComparison.map(({ name, computedKm, observedKm }) => (
                  <span key={name}>
                    {name} {Math.round(computedKm).toLocaleString("en-US")} /{" "}
                    {Math.round(observedKm).toLocaleString("en-US")} km
                  </span>
                ))}
              </span>
            )}
          </p>
        ) : comparingRemnants ? (
          <p className="mercury-impact__comparison">
            Remnants side by side · same scale, separate centers
          </p>
        ) : data && display === "density" ? (
          <p className="mercury-impact__comparison">
            {late
              ? "Fallback model · spherical accretors"
              : densityStatus === "error"
                ? "Density mesh unavailable · calculated particles"
                : densityStatus === "ready"
                  ? layered
                    ? "SPH density mesh · iron, olivine and basalt"
                    : "SPH density mesh · dispersed matter shown as particles"
                  : "Reconstructing 3D surface…"}
          </p>
        ) : data && display === "surface" ? (
          <p className="mercury-impact__comparison">
            {surfaceCaption}
            {localMass === null ? "" : ` · ${localMass.toFixed(3)} M⊕`}
          </p>
        ) : (
          data && (
            <ul className="mercury-impact__particle-key" aria-label="Particle colors">
              {(display === "fate"
                ? IMPACT_FATES
                : display === "iron"
                  ? materials.filter((_, i) => impactMaterialIsIron(i))
                  : display === "crust"
                    ? materials.filter((_, i) => impactMaterialIsCrust(i))
                    : materials
              ).map(({ label, color }) => (
                <li key={label}>
                  <span style={{ backgroundColor: color }} />
                  {label}
                </li>
              ))}
            </ul>
          )
        )}
        <div className="mercury-impact__controls-row">
          <div className="mercury-impact__views" role="group" aria-label="Camera view">
            <button
              type="button"
              disabled={!playbackReady}
              aria-pressed={view === "reference"}
              onClick={() => changeView("reference")}
            >
              Reference plane
            </button>
            <button
              type="button"
              disabled={!playbackReady}
              aria-pressed={view === "orbit"}
              onClick={() => changeView("orbit")}
            >
              Orbit in 3D
            </button>
          </div>
          {layered && (
            <label className="mercury-impact__follow">
              Run
              <select
                value={comparison.layeredRun}
                onChange={(event) => {
                  seek(0);
                  comparison.selectTrial(event.currentTarget.value as LayeredImpactRun);
                }}
              >
                <option value="size">Previous size trial</option>
                <option value="deep">High-resolution SPH</option>
                <option value="compare">Compare side by side</option>
                <option value="reference">Reference parameters</option>
              </select>
            </label>
          )}
          {data ? (
            <label className="mercury-impact__follow">
              Follow
              <select
                value={focus}
                onChange={(event) => setFocus(event.currentTarget.value as ImpactParticleFocus)}
                disabled={!playbackReady}
              >
                <option value="all">Both bodies</option>
                <option value="largest">
                  {evolving ? "Venus remnant" : merger ? "Body A core" : "Venus core"}
                </option>
                <option value="second">
                  {evolving ? "Mercury remnant" : merger ? "Body B core" : "Proto-Mercury core"}
                </option>
                {!merger && !layered && <option value="compare">Compare remnants</option>}
              </select>
            </label>
          ) : (
            <span className="mercury-impact__gesture">
              {view === "orbit" ? "Drag to rotate · scroll to zoom" : "Scroll to zoom"}
            </span>
          )}
        </div>
        <div className="mercury-impact__controls-row">
          <button
            type="button"
            className="mercury-impact__play"
            disabled={!playbackReady}
            onClick={togglePlayback}
          >
            {playing
              ? "Pause"
              : layered
                ? progress === 1
                  ? "Replay film"
                  : "Play film"
                : progress === 1
                  ? "Replay"
                  : "Play collision"}
          </button>
          <input
            aria-label={layered ? "Film timeline" : "Replay progress"}
            aria-valuetext={timeLabel}
            type="range"
            min={0}
            max={1000}
            step={1}
            value={Math.round(progress * 1000)}
            disabled={!playbackReady}
            onChange={(event) => seek(event.currentTarget.valueAsNumber / 1000)}
          />
          <span className="mercury-impact__progress">{timeLabel}</span>
        </div>
        {snapshots && (
          <div className="mercury-impact__storyboard" role="group" aria-label="Saved frames">
            <button
              type="button"
              aria-label="Previous saved frame"
              disabled={!playbackReady || evolving || previousFrame < 0}
              onClick={() => seekFrame(previousFrame)}
            >
              ←
            </button>
            <span>
              {evolving
                ? "After +8 h"
                : `${atSnapshot ? `Frame ${nextSnapshot + 1}` : `${nextSnapshot}–${nextSnapshot + 1}`} / ${snapshots.length}`}
            </span>
            <button
              type="button"
              aria-label="Next saved frame"
              disabled={
                !playbackReady || evolving || nextFrame < 0 || nextFrame >= snapshots.length
              }
              onClick={() => seekFrame(nextFrame)}
            >
              →
            </button>
          </div>
        )}
        <div
          className="mercury-impact__chapters"
          role="group"
          aria-label={layered ? "Film chapters" : "Collision phases"}
        >
          <div className="mercury-impact__phases">
            {phases.map((phase) => (
              <button
                key={phase.label}
                type="button"
                disabled={!playbackReady}
                aria-pressed={Math.abs(progress - phase.progress) < 0.0005}
                onClick={() => {
                  if ("compare" in phase && phase.compare) {
                    if (focus === "all") setFocus("compare");
                  } else if (focus === "compare") setFocus("all");
                  seek(phase.progress);
                }}
              >
                {phase.label}
              </button>
            ))}
          </div>
          {layered && (
            <div className="mercury-impact__phases mercury-impact__epochs">
              {MERCURY_EVOLUTION_PHASES.map(({ label, value }) => (
                <button
                  key={label}
                  type="button"
                  disabled={!playbackReady}
                  aria-pressed={evolving && epoch === label}
                  onClick={() => seek(impactTimelineAtEvolution(value))}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function MercuryImpactDetails({ comparison }: { comparison: MercuryImpactStudyState }) {
  const { angleDegrees, impactSpeedEscape, targetMassEarth, impactorMassEarth, video, paper } =
    MERCURY_IMPACT_REFERENCE;

  if (comparison.mode === "merger") {
    const run = comparison.run;
    return (
      <>
        <p className="mercury-impact__parameters">0.20 M⊕ each · head-on · 0.88× escape speed</p>
        {run && <MercuryMergerSummary run={run} />}
        <div className="mercury-impact__sources">
          <a href="https://doi.org/10.1088/0004-637X/745/1/79" target="_blank" rel="noreferrer">
            Collision regimes · Leinhardt &amp; Stewart (2012) ↗
          </a>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="mercury-impact__parameters">
        {angleDegrees}° from head-on ·{" "}
        {comparison.run?.metadata.impactSpeedEscape ?? impactSpeedEscape}× escape speed
        <br />
        {targetMassEarth} M⊕ target · {impactorMassEarth.toFixed(2)} M⊕ impactor
        {comparison.mode === "layered" && comparison.layeredRun === "size" && (
          <>
            <br />
            Size trial · impact speed varied within the published range
          </>
        )}
        {comparison.mode === "layered" &&
          (comparison.layeredRun === "deep" || comparison.comparing) && (
          <>
            <br />
            High-resolution run · size-trial encounter geometry · contact snapshots every 9 s
          </>
        )}
      </p>
      {comparison.comparing ? (
        <>
          <p>Shared time, follow target and camera scale. The standard Atlas film is unchanged.</p>
          {comparison.previous && comparison.run && (
            <>
              <details>
                <summary>Previous size trial · material fate</summary>
                <MercuryImpactRunSummary run={comparison.previous} />
              </details>
              <details open>
                <summary>High-resolution SPH · material fate</summary>
                <MercuryImpactRunSummary run={comparison.run} />
              </details>
            </>
          )}
        </>
      ) : comparison.physical ? (
        comparison.run && <MercuryImpactRunSummary run={comparison.run} />
      ) : (
        <p>
          The reference camera uses the plane of the published movie. Body outlines and major
          streams are traced from selected frames. Surface heating, turbulence and depth are visual
          estimates.
        </p>
      )}
      <div className="mercury-impact__sources">
        <a href={video} target="_blank" rel="noreferrer">
          Original 2D replay ↗
        </a>
        <a href={paper} target="_blank" rel="noreferrer">
          Asphaug &amp; Reufer (2014) ↗
        </a>
        {comparison.mode === "layered" && (
          <>
            <a href="https://link.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
              Surface colors · Solar System Scope / INOVE · CC BY 4.0 ↗
            </a>
            <a href="https://science.nasa.gov/mercury/facts/" target="_blank" rel="noreferrer">
              Mercury · NASA ↗
            </a>
            <a href="https://science.nasa.gov/venus/venus-facts/" target="_blank" rel="noreferrer">
              Venus · NASA ↗
            </a>
          </>
        )}
      </div>
    </>
  );
}

const percent = (fraction: number) => `${(100 * fraction).toFixed(1)}%`;

const MERGER_MATERIALS = IMPACT_MATERIALS.map(({ color }, index) => ({
  color,
  label: `Body ${index < 2 ? "A" : "B"} ${index % 2 ? "iron" : "silicate"}`,
}));

function MercuryMergerSummary({ run }: { run: MercuryImpactRun }) {
  const { metadata } = run;
  const mainMass = metadata.massEarthByFateAndMaterial[0].reduce((sum, mass) => sum + mass, 0);
  return (
    <>
      <p className="mercury-impact__result">
        +{metadata.timeEndHours} h · Largest remnant {mainMass.toFixed(3)} M⊕
      </p>
      <p>
        {metadata.particleCount.toLocaleString("en-US")} SPH particles ·{" "}
        {metadata.impactSpeedKmS.toFixed(2)} km/s at nominal contact
      </p>
      <p>
        Self-gravity, pressure and shock heating evolve both rocky mantles and iron cores for the
        full replay. Iron cores shows which body each iron particle originated in. Maximum energy
        drift {(100 * metadata.maxRelativeEnergyDrift).toPrecision(2)}%.
      </p>
    </>
  );
}

function MercuryImpactRunSummary({ run }: { run: MercuryImpactRun }) {
  const { metadata } = run;
  const layered = metadata.version >= 4;
  const materials = layered ? LAYERED_IMPACT_MATERIALS : IMPACT_MATERIALS;
  const late = run.reassembly?.metadata.samples.at(-1);
  const masses = late?.massEarthByFateAndMaterial ?? metadata.massEarthByFateAndMaterial;
  const remnantMasses = masses.map((materials) => materials.reduce((sum, mass) => sum + mass, 0));
  return (
    <>
      <p className="mercury-impact__result">
        {late && `+${late.hours / 24} days · `}Largest {remnantMasses[0].toFixed(3)} M⊕ · Second{" "}
        {remnantMasses[1].toFixed(3)} M⊕
        {remnantMasses[1] > 0 &&
          ` (${percent((masses[1][1] + masses[1][3]) / remnantMasses[1])} iron)`}
      </p>
      <p>
        {metadata.particleCount.toLocaleString("en-US")} SPH particles ·{" "}
        {metadata.impactSpeedKmS.toFixed(1)} km/s at nominal contact
        {layered && ` · ${metadata.frameCount} saved frames`}
      </p>
      {layered && metadata.newlyBoundParticles && metadata.newlyBoundMassEarth && (
        <p>
          At +{metadata.timeEndHours} h Venus contains {metadata.newlyBoundParticles[0]} particles (
          {metadata.newlyBoundMassEarth[0].toFixed(4)} M⊕) that were outside both main remnants at +
          {metadata.fallbackReferenceHours} h. Proto-Mercury contains{" "}
          {metadata.newlyBoundParticles[1]} ({metadata.newlyBoundMassEarth[1].toFixed(4)} M⊕).
        </p>
      )}
      <table className="mercury-impact__fates">
        <caption>
          Material fate at{" "}
          {late ? `+${late.hours / 24} days` : `+${metadata.timeEndHours.toFixed(2)} h`}
        </caption>
        <thead>
          <tr>
            <th scope="col">Origin</th>
            <th scope="col">Largest</th>
            <th scope="col">Second</th>
            <th scope="col">Outside both</th>
          </tr>
        </thead>
        <tbody>
          {(layered ? [1, 0, 4, 3, 2, 5] : [1, 3, 0, 2]).map((material) => {
            const total = masses.reduce((sum, group) => sum + group[material], 0);
            return (
              <tr key={material}>
                <th scope="row">{materials[material].label}</th>
                {masses.map((group, fate) => (
                  <td key={fate}>{percent(total > 0 ? group[material] / total : 0)}</td>
                ))}
              </tr>
            );
          })}
          <tr>
            <th scope="row">Total mass (M⊕)</th>
            {remnantMasses.map((mass, fate) => (
              <td key={fate}>{mass > 0 ? mass.toFixed(3) : "—"}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Iron by mass</th>
            {masses.map((group, fate) => (
              <td key={fate}>
                {remnantMasses[fate] > 0
                  ? percent((group[1] + group[3]) / remnantMasses[fate])
                  : "—"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p>
        Each material row is a share of that material at launch. Final fate colors apply the
        end-state assignment throughout the replay. Outside both includes debris and smaller groups.
      </p>
      {layered ? (
        <>
          <p>
            Each initial body has a {percent(metadata.coreMassFraction)} iron core, an olivine
            mantle and a {percent(metadata.crustMassFraction!)} basalt crust by mass. The thick
            crust is an exploratory assumption at this resolution. Every particle keeps evolving
            under self-gravity and pressure through +{metadata.timeEndHours} h. Maximum energy drift{" "}
            {(100 * metadata.maxRelativeEnergyDrift).toPrecision(2)}%.
          </p>
          <p>
            After the SPH run, free particles fly for two hours in the gravity of the moving
            remnants. Velocities come from the last saved SPH frames. The cooling view keeps the
            remnant volumes fixed. The closing comparison draws measured radii around those same
            remnants. Detached pieces of the density surface also fly with local SPH launch
            velocities. Radii describe the volume of each main connected surface.
          </p>
        </>
      ) : (
        <p>
          Exploratory low-resolution run. Both bodies start with{" "}
          {percent(metadata.coreMassFraction)} iron by mass. The calculation uses self-gravity,
          Tillotson pressure for iron and basalt, and shock viscosity. Bound groups at +
          {metadata.timeEndHours.toFixed(2)} h become accreting bodies in the isolated gravity
          continuation. During impact, debris glow follows calculated excess internal energy. Late
          crust formation and cooling are visual estimates. Maximum energy drift{" "}
          {(100 * metadata.maxRelativeEnergyDrift).toPrecision(2)}%.
        </p>
      )}
    </>
  );
}
