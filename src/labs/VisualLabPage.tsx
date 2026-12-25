import { CometStudy, CometStudyControls } from "./CometStudy";
import { QuasarSceneControls } from "./QuasarSceneControls";
import { COMPACT_BINARY_TRANSFER_STUDIES } from "../features/compact-objects/compactBinarySystems";
import { lazy, Suspense, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import type { CosmicWebLab } from "../engine/rendering/CosmicWebLab";
import type { CosmologicalSurveyLab } from "../engine/rendering/CosmologicalSurveyLab";
import { loadBinaryDensity } from "../features/compact-objects/binaryFlowData";
import type { MassTransferMechanism } from "../features/compact-objects/binaryMassTransfer";
import { FLOW_REFERENCES } from "../features/compact-objects/binaryFlowModel";
import type { VisualLab } from "../engine/rendering/VisualLab";
import {
  EXOPLANET_TEXTURE_SAMPLES,
  EXOPLANET_AUTO_PREVIEW_OBJECTS,
} from "./exoplanetTextureCatalog";
import { ExoplanetSurfaceControls } from "./ExoplanetSurfaceControls";
import {
  MercuryImpactDetails,
  MercuryImpactStudy,
  useMercuryImpactStudy,
} from "./MercuryImpactStudy";
import { BrownDwarfLabControls } from "./BrownDwarfLabControls";
import { BROWN_DWARF_LAB_SAMPLES } from "./brownDwarfLabCatalog";
import { COSMIC_BACKGROUND_SAMPLES } from "./cosmicBackgroundCatalog";
import { PLANCK_CMB_SOURCE, WORLD_SPHERE_VARIANTS } from "./worldSphereCatalog";
import {
  LOCAL_VOLUME_PILOT_OBJECTS,
  LOCAL_VOLUME_PILOT_SOURCES,
} from "../features/extragalactic/localVolumePilotCatalog";
import {
  getSavedAtlasVisualSettings,
  restoreFactoryAtlasVisualSettings,
  saveAtlasVisualSettings,
  type AtlasVisualSettings,
} from "../features/atlas/atlasVisualPreferences";
import type { ResolvedStarEffectSettings } from "../features/stellar/stellarVisualPolicy";
import { getSolarNavigationHostId } from "../features/solar/solarSystemTopology";
import {
  getSavedResolvedStarEffectDefaults,
  restoreFactoryResolvedStarEffectDefaults,
  saveResolvedStarEffectDefaults,
} from "../features/stellar/stellarVisualPreferences";
import {
  getVisualLabObjectCount,
  VISUAL_LAB_GROUPS,
  VISUAL_LAB_LANIAKEA_VARIANTS,
  VISUAL_LAB_MOONS,
  VISUAL_LAB_MILKY_WAY_VARIANTS,
  VISUAL_LAB_MEOWSA_OBJECTS,
  VISUAL_LAB_SOLAR_OBJECTS,
  VISUAL_LAB_STARS,
  VISUAL_LAB_TRAPPIST_PLANETS,
  type VisualLabGroupId,
} from "./visualLabCatalog";
import { StarsComparisonControls, StellarSurfaceControls } from "./StellarSurfaceControls";
import { PulsarBeamControls } from "./PulsarBeamControls";
import { BlackHoleLabControls } from "./BlackHoleLabControls";
import { CosmicWebLabControls } from "./CosmicWebLabControls";
import { CosmologicalSurveyLabControls } from "./CosmologicalSurveyLabControls";

const TrappistSurfaceControls = lazy(() => import("./TrappistSurfaceControls"));

export function VisualLabPage() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cosmicWebHostRef = useRef<HTMLDivElement | null>(null);
  const cosmologicalSurveyHostRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const labRef = useRef<VisualLab | null>(null);
  const [visualLab, setVisualLab] = useState<VisualLab | null>(null);
  const [cosmicWebLab, setCosmicWebLab] = useState<CosmicWebLab | null>(null);
  const [cosmologicalSurveyLab, setCosmologicalSurveyLab] = useState<CosmologicalSurveyLab | null>(
    null,
  );
  const [groupId, setGroupId] = useState<VisualLabGroupId>(() => {
    const requested = new URLSearchParams(window.location.search).get("group");
    return (
      VISUAL_LAB_GROUPS.find((group) => group.id === requested)?.id ??
      (window.location.pathname === "/lab/cosmic-web"
        ? "cosmic-web"
        : window.location.pathname === "/lab/cosmological-survey"
          ? "cosmological-survey"
          : "solar")
    );
  });
  const [selectedId, setSelectedId] = useState(() => getGroupObjects(groupId)[0]?.id ?? "mercury");
  const flowStudy =
    groupId === "mass-transfer" && COMPACT_BINARY_TRANSFER_STUDIES.find((s) => s.id === selectedId);
  const [cometActivity, setCometActivity] = useState(0.8);
  const [cometDustMode, setCometDustMode] = useState<"scientific" | "visual">("visual");
  const [cometEpoch, setCometEpoch] = useState(0);
  const [cometPlaying, setCometPlaying] = useState(false);
  const cometEpochRef = useRef(cometEpoch);
  useEffect(() => { cometEpochRef.current = cometEpoch; }, [cometEpoch]);
  useEffect(() => {
    if (groupId !== "comets" || !cometPlaying) return;
    const timer = window.setInterval(() => {
      const next = Math.min(100, cometEpochRef.current + 0.5);
      cometEpochRef.current = next;
      setCometEpoch(next);
      if (next >= 100) setCometPlaying(false);
    }, 100);
    return () => window.clearInterval(timer);
  }, [groupId, cometPlaying]);
  const [cometView, setCometView] = useState<"tail" | "nucleus">("tail");
  const [flowPlaying, setFlowPlaying] = useState(true);
  const [exoplanetAuto, setExoplanetAuto] = useState(true);
  const [dwarfPreviewOnly, setDwarfPreviewOnly] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [skyVisible, setSkyVisible] = useState(true);
  const [ambient, setAmbient] = useState(0.08);
  const [lightAzimuth, setLightAzimuth] = useState(42);
  const [fieldOfView, setFieldOfView] = useState(48);
  const [laniakeaKernelScale, setLaniakeaKernelScale] = useState(1);
  const [laniakeaGlow, setLaniakeaGlow] = useState(1);
  const [worldSphereBrightness, setWorldSphereBrightness] = useState(0.48);
  const [worldSphereContrast, setWorldSphereContrast] = useState(0.38);
  const [worldSphereGalaxyDensity, setWorldSphereGalaxyDensity] = useState(0.42);
  const [worldSphereWarmth, setWorldSphereWarmth] = useState(0);
  const [worldSphereRotation, setWorldSphereRotation] = useState(0);
  const [starEffects, setStarEffects] = useState<ResolvedStarEffectSettings>(() =>
    getSavedResolvedStarEffectDefaults(),
  );
  const [stellarDefaultsSaved, setStellarDefaultsSaved] = useState(false);
  const [atlasVisuals, setAtlasVisuals] = useState<AtlasVisualSettings>(() =>
    getSavedAtlasVisualSettings(),
  );
  const [atlasVisualsSaved, setAtlasVisualsSaved] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [cosmicWebStatus, setCosmicWebStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );
  const [cosmologicalSurveyStatus, setCosmologicalSurveyStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");

  const [mercuryImpactStatus, setMercuryImpactStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const isMercuryImpact = groupId === "mercury-impact";
  const mercuryImpactStudy = useMercuryImpactStudy(isMercuryImpact);
  const specialGroup =
    isMercuryImpact ||
    groupId === "comets" ||
    groupId === "cosmic-web" ||
    groupId === "cosmological-survey";
  const sceneStatus = isMercuryImpact ? mercuryImpactStatus : status;

  const group = VISUAL_LAB_GROUPS.find((candidate) => candidate.id === groupId)!;
  const objects = useMemo(
    () =>
      groupId === "exoplanet-textures" && exoplanetAuto
        ? EXOPLANET_AUTO_PREVIEW_OBJECTS
        : getGroupObjects(groupId),
    [groupId, exoplanetAuto],
  );
  const selectedLocalVolumeObject =
    groupId === "local-volume"
      ? LOCAL_VOLUME_PILOT_OBJECTS.find((object) => object.id === selectedId)
      : undefined;

  useEffect(() => {
    if (
      window.location.pathname === "/lab/cosmic-web" ||
      window.location.pathname === "/lab/cosmological-survey"
    ) {
      window.history.replaceState(null, "", `/lab/visuals${window.location.search}`);
    }
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let instance: VisualLab | null = null;

    void import("../engine/rendering/VisualLab")
      .then(({ VisualLab }) => VisualLab.create(host))
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        instance = created;
        labRef.current = created;
        setVisualLab(created);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      labRef.current = null;
      instance?.dispose();
    };
  }, []);

  useEffect(() => {
    if (status === "ready") labRef.current?.setRenderingEnabled(!specialGroup);
  }, [specialGroup, status]);

  const openSelectedGroup = useEffectEvent(() => {
    if (groupId !== "mercury-impact" && groupId !== "comets") {
      labRef.current?.setGroup(groupId, flowStudy ? flowStudy.id : undefined);
    }
  });
  useEffect(() => {
    if (status === "ready" && !specialGroup) openSelectedGroup();
  }, [groupId, specialGroup, status]);

  useEffect(() => {
    if (groupId !== "cosmic-web") return;
    const host = cosmicWebHostRef.current;
    if (!host) return;
    let cancelled = false;
    let instance: CosmicWebLab | null = null;
    setCosmicWebStatus("loading");

    void import("../engine/rendering/CosmicWebLab")
      .then(({ CosmicWebLab }) => CosmicWebLab.create(host))
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        instance = created;
        setCosmicWebLab(created);
        setCosmicWebStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setCosmicWebStatus("error");
      });

    return () => {
      cancelled = true;
      instance?.dispose();
      setCosmicWebLab(null);
      setCosmicWebStatus("idle");
    };
  }, [groupId]);

  useEffect(() => {
    if (groupId !== "cosmological-survey") return;
    const host = cosmologicalSurveyHostRef.current;
    if (!host) return;
    let cancelled = false;
    let instance: CosmologicalSurveyLab | null = null;
    setCosmologicalSurveyStatus("loading");

    void import("../engine/rendering/CosmologicalSurveyLab")
      .then(({ CosmologicalSurveyLab }) => CosmologicalSurveyLab.create(host))
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        instance = created;
        setCosmologicalSurveyLab(created);
        const loadState = created.getLoadState();
        if (loadState.status === "failed") {
          console.error("Unable to load the L10 cosmological survey layer:", loadState.message);
        }
        setCosmologicalSurveyStatus(loadState.status === "ready" ? "ready" : "error");
      })
      .catch((error: unknown) => {
        console.error("Unable to create the L10 cosmological survey lab:", error);
        if (!cancelled) setCosmologicalSurveyStatus("error");
      });

    return () => {
      cancelled = true;
      instance?.dispose();
      setCosmologicalSurveyLab(null);
      setCosmologicalSurveyStatus("idle");
    };
  }, [groupId]);

  useEffect(() => {
    if (
      isMercuryImpact ||
      groupId === "comets" ||
      (groupId === "cosmic-web" && cosmicWebStatus !== "ready") ||
      (groupId === "cosmological-survey" && cosmologicalSurveyStatus !== "ready") ||
      (!specialGroup && status !== "ready")
    )
      return;
    const host =
      groupId === "cosmic-web"
        ? cosmicWebHostRef.current
        : groupId === "cosmological-survey"
          ? cosmologicalSurveyHostRef.current
          : hostRef.current;
    const panel = panelRef.current;
    if (!host || !panel) return;

    const updateViewportInset = () => {
      const hostBounds = host.getBoundingClientRect();
      const panelBounds = panel.getBoundingClientRect();
      const overlapsCanvas =
        panelBounds.left < hostBounds.right &&
        panelBounds.right > hostBounds.left &&
        panelBounds.top < hostBounds.bottom &&
        panelBounds.bottom > hostBounds.top;
      const isSidePanel = panelBounds.width <= hostBounds.width * 0.6;
      const rightInset =
        overlapsCanvas && isSidePanel
          ? Math.max(0, hostBounds.right - Math.max(hostBounds.left, panelBounds.left))
          : 0;
      labRef.current?.setViewportRightInset(rightInset);
      cosmicWebLab?.setViewportRightInset(rightInset);
      cosmologicalSurveyLab?.setViewportRightInset(rightInset);
    };

    const observer = new ResizeObserver(updateViewportInset);
    observer.observe(host);
    observer.observe(panel);
    window.addEventListener("resize", updateViewportInset);
    updateViewportInset();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateViewportInset);
    };
  }, [
    cosmologicalSurveyLab,
    cosmologicalSurveyStatus,
    cosmicWebLab,
    cosmicWebStatus,
    groupId,
    isMercuryImpact,
    specialGroup,
    status,
  ]);

  useEffect(() => {
    if (status === "ready") labRef.current?.setStarEffects(starEffects);
  }, [starEffects, status]);

  useEffect(() => {
    if (status === "ready") labRef.current?.setAtlasVisualSettings(atlasVisuals);
  }, [atlasVisuals, status]);

  const updateStarEffect = <Key extends keyof ResolvedStarEffectSettings>(
    key: Key,
    value: ResolvedStarEffectSettings[Key],
  ) => {
    setStellarDefaultsSaved(false);
    setStarEffects((current) => ({ ...current, [key]: value }));
  };

  const updateConstellationVisual = <Key extends keyof AtlasVisualSettings["constellation"]>(
    key: Key,
    value: AtlasVisualSettings["constellation"][Key],
  ) => {
    setAtlasVisualsSaved(false);
    setAtlasVisuals((current) => ({
      ...current,
      constellation: { ...current.constellation, [key]: value },
    }));
  };

  const updateL3StarVisual = <Key extends keyof AtlasVisualSettings["l3Stars"]>(
    key: Key,
    value: AtlasVisualSettings["l3Stars"][Key],
  ) => {
    setAtlasVisualsSaved(false);
    setAtlasVisuals((current) => ({
      ...current,
      l3Stars: { ...current.l3Stars, [key]: value },
    }));
  };

  const updateDeepSpaceVisual = <Key extends keyof AtlasVisualSettings["deepSpace"]>(
    key: Key,
    value: AtlasVisualSettings["deepSpace"][Key],
  ) => {
    setAtlasVisualsSaved(false);
    setAtlasVisuals((current) => ({
      ...current,
      deepSpace: { ...current.deepSpace, [key]: value },
    }));
  };

  const updateOrbitVisual = <Key extends keyof AtlasVisualSettings["orbit"]>(
    key: Key,
    value: AtlasVisualSettings["orbit"][Key],
  ) => {
    setAtlasVisualsSaved(false);
    setAtlasVisuals((current) => ({
      ...current,
      orbit: { ...current.orbit, [key]: value },
    }));
  };

  const selectGroup = (nextGroupId: VisualLabGroupId) => {
    const nextObjects = getGroupObjects(nextGroupId);
    setGroupId(nextGroupId);
    setSelectedId(nextObjects[0]?.id ?? "");
  };

  const focusObject = (id: string) => {
    setSelectedId(id);
    labRef.current?.focusObject(id);
  };

  return (
    <main className="visual-lab">
      <div
        ref={hostRef}
        className={`visual-lab__canvas ${specialGroup ? "is-hidden" : ""}`}
        aria-hidden="true"
      />
      <div
        ref={cosmologicalSurveyHostRef}
        className={`visual-lab__canvas ${groupId === "cosmological-survey" ? "" : "is-hidden"}`}
        role="img"
        aria-label="L10 comparison of evolving-volume, ridge, slice, morphology and observed DESI variants"
      />
      <div
        ref={cosmicWebHostRef}
        className={`visual-lab__canvas ${groupId === "cosmic-web" ? "" : "is-hidden"}`}
        role="img"
        aria-label="Nearby cosmic web in Galactic longitude, latitude and observed redshift space"
      />
      {groupId === "comets" && (
        <CometStudy
          activity={cometActivity}
          view={cometView}
          dustMode={cometDustMode}
          epoch={cometEpoch}
        />
      )}
      {isMercuryImpact ? (
        <MercuryImpactStudy
          onStatusChange={setMercuryImpactStatus}
          comparison={mercuryImpactStudy}
        />
      ) : (
        <div className="visual-lab__vignette" />
      )}

      <header className="visual-lab__header glass-panel">
        <div>
          <p className="eyebrow">DEVELOPMENT TOOL</p>
          <h1>Visual Lab</h1>
        </div>
        <div className="visual-lab__header-actions">
          {groupId === "brown-dwarfs" ? (
            <button
              type="button"
              aria-expanded={!dwarfPreviewOnly}
              aria-controls="visual-lab-controls"
              onClick={() => setDwarfPreviewOnly((value) => !value)}
            >
              {dwarfPreviewOnly ? "Show controls" : "Hide controls"}
            </button>
          ) : null}
          <span className={`visual-lab__status visual-lab__status--${sceneStatus}`}>
            {groupId === "cosmic-web"
              ? cosmicWebStatus === "ready"
                ? "Scene ready"
                : cosmicWebStatus === "error"
                  ? "Renderer error"
                  : "Loading"
              : groupId === "cosmological-survey"
                ? cosmologicalSurveyStatus === "ready"
                  ? "Scene ready"
                  : cosmologicalSurveyStatus === "error"
                    ? "Data or renderer error"
                    : "Loading"
                : sceneStatus === "ready"
                  ? "Scene ready"
                  : sceneStatus === "error"
                    ? "Renderer error"
                    : "Loading"}
          </span>
          <a href="/lab/solar?forceWebgl=1">Back to Talk to Stars</a>
        </div>
      </header>

      <aside
        id="visual-lab-controls"
        ref={panelRef}
        className="visual-lab__panel glass-panel"
        style={groupId === "brown-dwarfs" && dwarfPreviewOnly ? { display: "none" } : undefined}
        aria-label="Visual lab controls"
      >
        {isMercuryImpact && (
          <section className="visual-lab__group-copy">
            <h2>{mercuryImpactStudy.mode === "merger" ? "Head-on merger" : group.label}</h2>
            <p>
              {mercuryImpactStudy.mode === "merger"
                ? "Two differentiated protoplanets collide and settle under their own gravity."
                : group.description}
            </p>
            <MercuryImpactDetails comparison={mercuryImpactStudy} />
          </section>
        )}
        <section>
          <p className="eyebrow">TEST SET</p>
          <div className="visual-lab__groups">
            {VISUAL_LAB_GROUPS.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className={candidate.id === groupId ? "is-active" : ""}
                onClick={() => selectGroup(candidate.id)}
              >
                <span>
                  {candidate.shortLabel} · {candidate.level}
                </span>
                <small>{getVisualLabObjectCount(candidate.id)}</small>
              </button>
            ))}
          </div>
          {!isMercuryImpact && (
            <div className="visual-lab__group-copy">
              <h2>{group.label}</h2>
              <p>{group.description}</p>
            </div>
          )}
        </section>

        {groupId === "comets" && (
          <CometStudyControls
            activity={cometActivity}
            dustMode={cometDustMode}
            onDustModeChange={setCometDustMode}
            epoch={cometEpoch}
            onEpochChange={setCometEpoch}
            playing={cometPlaying}
            onPlayingChange={(playing) => {
              if (playing && cometEpoch >= 100) setCometEpoch(-100);
              setCometPlaying(playing);
            }}
            onActivityChange={setCometActivity}
            onViewChange={setCometView}
          />
        )}
        {groupId === "trappist" && (
          <Suspense fallback={<p role="status">Loading surface choices…</p>}>
            <TrappistSurfaceControls lab={visualLab} selectedId={selectedId} />
          </Suspense>
        )}
        {groupId === "stars" && <StarsComparisonControls lab={visualLab} starId={selectedId} />}
        {groupId === "stellar-surfaces" ? (
          <StellarSurfaceControls lab={visualLab} />
        ) : groupId === "quasars" ? (
          <QuasarSceneControls lab={visualLab} />
        ) : groupId === "pulsars" ? (
          <PulsarBeamControls lab={visualLab} />
        ) : groupId === "cosmic-web" ? (
          <CosmicWebLabControls lab={cosmicWebLab} />
        ) : groupId === "cosmological-survey" ? (
          <CosmologicalSurveyLabControls lab={cosmologicalSurveyLab} />
        ) : isMercuryImpact || groupId === "comets" ? null : (
          <section className="visual-lab__objects">
            <p className="eyebrow">OBJECTS · CLICK TO FRAME</p>
            <div className="visual-lab__object-grid">
              {objects.map((object) => (
                <button
                  key={object.id}
                  type="button"
                  className={selectedId === object.id ? "is-active" : ""}
                  onClick={() => focusObject(object.id)}
                >
                  <span>{object.name}</span>
                  {object.note ? <small>{object.note}</small> : null}
                </button>
              ))}
            </div>
          </section>
        )}

        {groupId === "mass-transfer" && (
          <section className="visual-lab__objects">
            {flowStudy && (
              <FlowSnapshotCredit key={flowStudy.mechanism} mechanism={flowStudy.mechanism} />
            )}
            <p className="eyebrow">Viewing angle and scale</p>
            <div className="visual-lab__object-grid">
              {(["oblique", "top", "edge", "inner", "conjunction"] as const).map((view, i) => (
                <button
                  key={view}
                  disabled={!visualLab}
                  onClick={() => visualLab?.setFlowView(view)}
                >
                  {["Oblique", "Face-on", "Edge-on", "Inner disk", "Donor behind black hole"][i]}
                </button>
              ))}
              <button
                disabled={!visualLab}
                onClick={() => {
                  visualLab?.setFlowPlaying(!flowPlaying);
                  setFlowPlaying(!flowPlaying);
                }}
              >
                {flowPlaying ? "Pause inner disk" : "Play inner disk"}
              </button>
            </div>
          </section>
        )}
        {groupId === "exoplanet-textures" ? (
          <ExoplanetSurfaceControls lab={visualLab} onModeChange={setExoplanetAuto} />
        ) : null}
        {groupId === "brown-dwarfs" ? <BrownDwarfLabControls lab={visualLab} /> : null}

        {groupId === "black-hole" ? (
          <BlackHoleLabControls lab={visualLab} ready={status === "ready"} />
        ) : null}

        {!specialGroup &&
        groupId !== "stellar-surfaces" &&
        groupId !== "pulsars" &&
        groupId !== "mass-transfer" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">CONTROLLED CONDITIONS</p>
            <label className="visual-lab__toggle">
              <input
                type="checkbox"
                checked={autoRotate}
                onChange={(event) => {
                  setAutoRotate(event.target.checked);
                  labRef.current?.setAutoRotate(event.target.checked);
                }}
              />
              <span>Auto rotation</span>
            </label>
            {groupId !== "quasars" &&
            groupId !== "laniakea" &&
            groupId !== "world-sphere" &&
            groupId !== "black-hole" ? (
              <>
                <label className="visual-lab__toggle">
                  <input
                    type="checkbox"
                    checked={skyVisible}
                    onChange={(event) => {
                      setSkyVisible(event.target.checked);
                      labRef.current?.setSkyVisible(event.target.checked);
                    }}
                  />
                  <span>Gaia sky sphere</span>
                </label>
                <label>
                  <span>Ambient fill</span>
                  <output>{ambient.toFixed(2)}</output>
                  <input
                    type="range"
                    min="0"
                    max="0.3"
                    step="0.01"
                    value={ambient}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setAmbient(value);
                      labRef.current?.setAmbientIntensity(value);
                    }}
                  />
                </label>
                <label>
                  <span>Key-light azimuth</span>
                  <output>{lightAzimuth}°</output>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value={lightAzimuth}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setLightAzimuth(value);
                      labRef.current?.setLightAzimuth(value);
                    }}
                  />
                </label>
              </>
            ) : null}
            <label>
              <span>Wide view</span>
              <output>{fieldOfView}°</output>
              <input
                type="range"
                min="35"
                max="100"
                step="1"
                value={fieldOfView}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setFieldOfView(value);
                  labRef.current?.setFieldOfView(value);
                }}
              />
            </label>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => labRef.current?.resetCamera()}
            >
              Reset camera
            </button>
            <p className="visual-lab__hint">Drag to orbit · wheel to zoom · right-drag to pan</p>
          </section>
        ) : null}

        {groupId === "milky-way" ? (
          <section className="visual-lab__tuning visual-lab__milky-way-notes">
            <p className="eyebrow">COMPARISON BASIS</p>
            <p className="visual-lab__hint">
              The first six views use the same readable 26 kpc volume reference. The second option
              is a flat scientific artwork, not a photograph. Artwork:{" "}
              <a
                href="https://www.eso.org/public/images/eso1339g/"
                target="_blank"
                rel="noreferrer"
              >
                NASA/JPL-Caltech/ESO/R. Hurt
              </a>{" "}
              (CC BY 4.0). The third ray-marches Gaia Sky’s official low-res emissive and dust
              volumes together, with a sparse synthetic star layer standing in for Gaia Sky’s
              separate STAR/HII billboards. It omits occupancy acceleration and the depth pre-pass
              in this isolated lab scene. The fourth reconstructs Gaia Sky 2.2.0’s older five-layer
              billboard model from its official stars, bulge, gas, H II and arm-dust positions. The
              fifth keeps the Gaia DR3 volume and dust extinction, adds a face-on integration of its
              emissive field for unresolved starlight, and uses synthetic points only as a
              subordinate sparkle layer. The sixth leaves the third model’s volume, dust and sparse
              stars unchanged, adding only a blurred projection of that same emissive field as soft
              local haze. The seventh is the closest Gaia Sky 3.9.2 adaptation: it uses the official
              medium emissive and dust volumes, all 23,880 STAR records, 516 H II records and the
              official billboard textures. The same dust volume supplies graded face-on attenuation
              for the billboard layers; there is no Solar-neighbourhood cutout. Its complete
              volume-and-billboard assembly is uniformly scaled to 44% to fit the comparison row; no
              catalogue coordinates are clipped or radially compressed, so its internal proportions
              and full outer halo are preserved. The face-on view is mirrored into the same
              handedness as the other six variants.
            </p>
            <div className="source-links visual-lab__hint">
              <a
                href="https://gaiasky.space/news/2026/10/gaiasky-3.9.2/"
                target="_blank"
                rel="noreferrer"
              >
                Gaia Sky 3.9.2 source notes ↗
              </a>
              <a
                href="https://tonisagrista.com/blog/2019/gaia-sky-220/"
                target="_blank"
                rel="noreferrer"
              >
                Gaia Sky 2.2.0 particle model ↗
              </a>
            </div>
          </section>
        ) : null}

        {groupId === "cosmic-backgrounds" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">L4/L5 BACKGROUND STUDY</p>
            <label>
              <span>Background brightness</span>
              <output>{atlasVisuals.deepSpace.brightness.toFixed(2)}×</output>
              <input
                type="range"
                aria-label="Background brightness"
                min="0.1"
                max="3"
                step="0.01"
                value={atlasVisuals.deepSpace.brightness}
                onChange={(event) =>
                  updateDeepSpaceVisual("brightness", Number(event.target.value))
                }
              />
            </label>
            <p className="visual-lab__hint">
              Euclid and Hubble are tiny observed fields, not sphere textures. The published 2MASS
              composition covers the sky but includes a Milky Way point-source overlay and an
              equal-area projection. The XSC observed draft uses 151,051 real J2000 sources with
              measured J/H/K photometry and shapes; glyphs are magnified 24× for whole-sky
              legibility. Its dark |b| &lt; 10° band is an explicit reliability mask, not a missing
              texture. The modelled XSC globe adds 29,707 statistical sources inside that mask,
              using longitude-smoothed density and real photometry and shapes sampled from the
              adjacent 10° &lt; |b| &lt; 20° control bands. These are plausible population marks,
              not recovered galaxies. All three candidates are actual inside-out globes; enable Auto
              rotation to inspect their poles and seams. The fully derived Atlas cube uses 240,000
              deterministic, non-catalogued marks with no Galactic disk or preferred plane. The Gaia
              sky sphere is suppressed behind this comparison set.
            </p>
            <div className="source-links visual-lab__hint">
              {COSMIC_BACKGROUND_SAMPLES.filter((sample) => sample.sourceUrl).map((sample) => (
                <a key={sample.id} href={sample.sourceUrl} target="_blank" rel="noreferrer">
                  {sample.sourceLabel} ↗
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {groupId === "world-sphere" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">INSIDE-OUT WORLD SPHERE</p>
            <label>
              <span>Brightness</span>
              <output>{worldSphereBrightness.toFixed(2)}×</output>
              <input
                type="range"
                aria-label="World sphere brightness"
                min="0.2"
                max="1.6"
                step="0.01"
                value={worldSphereBrightness}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWorldSphereBrightness(value);
                  labRef.current?.setWorldSphereBrightness(value);
                }}
              />
            </label>
            <label>
              <span>CMB pattern contrast</span>
              <output>{Math.round(worldSphereContrast * 100)}%</output>
              <input
                type="range"
                aria-label="CMB pattern contrast"
                min="0"
                max="1"
                step="0.01"
                value={worldSphereContrast}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWorldSphereContrast(value);
                  labRef.current?.setWorldSphereContrast(value);
                }}
              />
            </label>
            <label>
              <span>Extragalactic field density</span>
              <output>{Math.round(worldSphereGalaxyDensity * 100)}%</output>
              <input
                type="range"
                aria-label="World sphere extragalactic field density"
                min="0"
                max="1"
                step="0.01"
                value={worldSphereGalaxyDensity}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWorldSphereGalaxyDensity(value);
                  labRef.current?.setWorldSphereGalaxyDensity(value);
                }}
              />
            </label>
            <label>
              <span>Tint</span>
              <output>
                {worldSphereWarmth < -0.05
                  ? `cool ${Math.round(Math.abs(worldSphereWarmth) * 100)}%`
                  : worldSphereWarmth > 0.05
                    ? `warm ${Math.round(worldSphereWarmth * 100)}%`
                    : "neutral"}
              </output>
              <input
                type="range"
                aria-label="World sphere tint"
                min="-1"
                max="1"
                step="0.01"
                value={worldSphereWarmth}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWorldSphereWarmth(value);
                  labRef.current?.setWorldSphereWarmth(value);
                }}
              />
            </label>
            <label>
              <span>Map rotation</span>
              <output>{worldSphereRotation}°</output>
              <input
                type="range"
                aria-label="World sphere rotation"
                min="-180"
                max="180"
                step="1"
                value={worldSphereRotation}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setWorldSphereRotation(value);
                  labRef.current?.setWorldSphereRotation(value);
                }}
              />
            </label>
            <p className="visual-lab__hint">
              This comparison is scoped only to L8. The Lab shows each inside-out sphere from the
              outside so its overall distribution and seam can be inspected; in the Atlas, the L8
              camera sits at the sphere's centre. The extragalactic field has no Milky Way plane and
              is a derived display texture, not a catalogue. The CMB option uses the observed Planck
              Legacy 2018 temperature-anisotropy map, inverse-projected from the published Mollweide
              reference and shown in grayscale. It is microwave structure at the last-scattering
              surface, not visible-light scenery. The hybrid keeps those two layers explicitly
              separate.
            </p>
            <div className="source-links visual-lab__hint">
              <a href={PLANCK_CMB_SOURCE.sourceUrl} target="_blank" rel="noreferrer">
                {PLANCK_CMB_SOURCE.sourceLabel} ↗
              </a>
            </div>
          </section>
        ) : null}

        {groupId === "local-volume" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">SCIENTIFIC PILOT · J2000</p>
            {selectedLocalVolumeObject ? (
              <p className="visual-lab__hint">
                <strong>{selectedLocalVolumeObject.familyLabel}</strong>
                <br />
                {selectedLocalVolumeObject.distanceMpc.toFixed(2)} Mpc ·{" "}
                {selectedLocalVolumeObject.distanceMethod}
                <br />
                RA {selectedLocalVolumeObject.raDegrees.toFixed(3)}° · Dec{" "}
                {selectedLocalVolumeObject.decDegrees.toFixed(3)}°
                {selectedLocalVolumeObject.morphology ? (
                  <>
                    <br />
                    {selectedLocalVolumeObject.morphology.angularMajorArcminutes
                      ? "D26"
                      : "Model diameter"}{" "}
                    {selectedLocalVolumeObject.morphology.physicalMajorKpc.toFixed(1)} kpc · b/a{" "}
                    {selectedLocalVolumeObject.morphology.axisRatio.toFixed(2)}
                    {selectedLocalVolumeObject.morphology.inclinationDegrees != null
                      ? ` · i ${selectedLocalVolumeObject.morphology.inclinationDegrees}°`
                      : ""}
                    {selectedLocalVolumeObject.morphology.positionAngleDegrees != null
                      ? ` · PA ${selectedLocalVolumeObject.morphology.positionAngleDegrees}°`
                      : ""}
                  </>
                ) : null}
                {selectedLocalVolumeObject.observation ? (
                  <>
                    <br />
                    {selectedLocalVolumeObject.observation.survey} · FoV{" "}
                    {selectedLocalVolumeObject.observation.fieldOfViewDegrees.toFixed(2)}° · N↑ E←
                  </>
                ) : selectedLocalVolumeObject.representation === "derived-model" ? (
                  <>
                    <br />
                    Derived Galactic-disc model · no external photograph exists
                  </>
                ) : null}
                {selectedLocalVolumeObject.aliases.length > 0 ? (
                  <>
                    <br />
                    {selectedLocalVolumeObject.aliases.join(" · ")}
                  </>
                ) : null}
              </p>
            ) : null}
            <p className="visual-lab__hint">
              Positions preserve the catalogue’s heliocentric radial distance in a J2000 equatorial
              frame. Overview thumbnails are transparent silhouettes extracted from the same DSS2
              fields and fixed in each object’s J2000 north/east tangent frame — they never turn to
              face the camera. One global 30× overview magnification preserves their relative D26
              sizes while keeping them readable. Click a galaxy to replace that thumbnail with its
              true physical-size survey plate. Cyan ellipses encode UNGC D26 and b/a at the RC3
              position angle. The observed projection is fixed, but it is not presented as a fully
              resolved 3D disc plane: inclination alone leaves the near-side sign ambiguous. The
              Milky Way is an explicitly marked geometric model because no external observation
              exists. Virgo and Fornax remain L6 gateways rather than fake single-galaxy images.
            </p>
            <div className="source-links visual-lab__hint">
              {LOCAL_VOLUME_PILOT_SOURCES.map((source) => (
                <a key={source.id} href={source.url} target="_blank" rel="noreferrer">
                  {source.title} ↗
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {groupId === "laniakea" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">L8 · MATCHED CF4 DENSITY</p>
            <label>
              <span>Kernel radius</span>
              <output>{laniakeaKernelScale.toFixed(2)}×</output>
              <input
                type="range"
                aria-label="Laniakea kernel radius"
                min="0.5"
                max="1.8"
                step="0.05"
                value={laniakeaKernelScale}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setLaniakeaKernelScale(value);
                  labRef.current?.setLaniakeaKernelScale(value);
                }}
              />
            </label>
            <label>
              <span>Glow density</span>
              <output>{laniakeaGlow.toFixed(2)}×</output>
              <input
                type="range"
                aria-label="Laniakea glow density"
                min="0.25"
                max="2"
                step="0.05"
                value={laniakeaGlow}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setLaniakeaGlow(value);
                  labRef.current?.setLaniakeaGlow(value);
                }}
              />
            </label>
            <p className="visual-lab__hint">
              All three views use the same 4,888 derived density samples and intensities. They are
              not individual galaxies. The Atlas now uses the point view so L8 transitions
              consistently into the L9 tracer field; these points still represent reconstruction
              samples, not catalogue galaxies. Cloudlet spheres and Gaussian splats remain display
              comparisons, not physical objects.
            </p>
          </section>
        ) : null}

        {groupId === "stars" ? (
          <section className="visual-lab__tuning visual-lab__stellar-effects">
            <p className="eyebrow">STELLAR EFFECTS · LIVE</p>
            <label>
              <span>3D cone count</span>
              <output>{starEffects.spiculeCount}</output>
              <input
                type="range"
                min="0"
                max="1200"
                step="8"
                value={starEffects.spiculeCount}
                onChange={(event) => updateStarEffect("spiculeCount", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Cone length</span>
              <output>{starEffects.spiculeLength.toFixed(3)} R★</output>
              <input
                type="range"
                min="0.01"
                max="0.2"
                step="0.005"
                value={starEffects.spiculeLength}
                onChange={(event) => updateStarEffect("spiculeLength", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Cone base radius</span>
              <output>{starEffects.spiculeBaseRadius.toFixed(3)} R★</output>
              <input
                type="range"
                min="0.001"
                max="0.025"
                step="0.001"
                value={starEffects.spiculeBaseRadius}
                onChange={(event) =>
                  updateStarEffect("spiculeBaseRadius", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Height uniformity</span>
              <output>{starEffects.spiculeHeightUniformity.toFixed(0)}%</output>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={starEffects.spiculeHeightUniformity}
                onChange={(event) =>
                  updateStarEffect("spiculeHeightUniformity", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Cone opacity</span>
              <output>{starEffects.spiculeOpacity.toFixed(2)}</output>
              <input
                type="range"
                min="0"
                max="0.8"
                step="0.01"
                value={starEffects.spiculeOpacity}
                onChange={(event) => updateStarEffect("spiculeOpacity", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Cone tip opacity</span>
              <output>{starEffects.spiculeTipOpacity.toFixed(2)}</output>
              <input
                type="range"
                min="0"
                max="0.8"
                step="0.01"
                value={starEffects.spiculeTipOpacity}
                onChange={(event) =>
                  updateStarEffect("spiculeTipOpacity", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Soft corona size</span>
              <output>{starEffects.coronaScale.toFixed(2)}×</output>
              <input
                type="range"
                min="1.3"
                max="4.5"
                step="0.05"
                value={starEffects.coronaScale}
                onChange={(event) => updateStarEffect("coronaScale", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Soft corona opacity</span>
              <output>{starEffects.coronaOpacity.toFixed(2)}</output>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={starEffects.coronaOpacity}
                onChange={(event) => updateStarEffect("coronaOpacity", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Local-system glow size</span>
              <output>{starEffects.systemGlowPixels}px</output>
              <input
                type="range"
                min="24"
                max="200"
                step="2"
                value={starEffects.systemGlowPixels}
                onChange={(event) =>
                  updateStarEffect("systemGlowPixels", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Local-system glow opacity</span>
              <output>{starEffects.systemGlowOpacity.toFixed(2)}</output>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={starEffects.systemGlowOpacity}
                onChange={(event) =>
                  updateStarEffect("systemGlowOpacity", Number(event.target.value))
                }
              />
            </label>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => labRef.current?.previewL2Glow()}
            >
              Preview system glow distance
            </button>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setStellarDefaultsSaved(false);
                setStarEffects(getSavedResolvedStarEffectDefaults());
              }}
            >
              Reset stellar defaults
            </button>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setStarEffects(saveResolvedStarEffectDefaults(starEffects));
                setStellarDefaultsSaved(true);
              }}
            >
              {stellarDefaultsSaved ? "Saved as defaults" : "Save current as defaults"}
            </button>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setStellarDefaultsSaved(false);
                setStarEffects(restoreFactoryResolvedStarEffectDefaults());
              }}
            >
              Restore factory defaults
            </button>
            <p className="visual-lab__hint">
              “Preview system glow distance” moves the camera far enough to expose the glow around
              the selected stellar disk. “Save current as defaults” applies these values to future
              Visual Lab and Talk to Stars sessions on this origin.
            </p>
          </section>
        ) : null}

        {groupId === "l3-stars" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">L3 RICH STARS · LIVE</p>
            <label>
              <span>Core + halo radius</span>
              <output>{atlasVisuals.l3Stars.radiusScale.toFixed(2)}×</output>
              <input
                type="range"
                min="0.2"
                max="2"
                step="0.01"
                value={atlasVisuals.l3Stars.radiusScale}
                onChange={(event) => updateL3StarVisual("radiusScale", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Core + halo brightness</span>
              <output>{atlasVisuals.l3Stars.brightness.toFixed(2)}×</output>
              <input
                type="range"
                min="0.05"
                max="1"
                step="0.01"
                value={atlasVisuals.l3Stars.brightness}
                onChange={(event) => updateL3StarVisual("brightness", Number(event.target.value))}
              />
            </label>
            <p className="visual-lab__hint">
              The preview uses the Atlas core and halo textures, all three magnitude bins and a
              dense overlap near the centre. Gaia background points and L2 star markers are not
              affected.
            </p>
          </section>
        ) : null}

        {groupId === "constellations" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">CONSTELLATIONS · L2 LIVE</p>
            <label>
              <span>Star brightness</span>
              <output>{atlasVisuals.constellation.starBrightness.toFixed(2)}×</output>
              <input
                type="range"
                min="0"
                max="2"
                step="0.01"
                value={atlasVisuals.constellation.starBrightness}
                onChange={(event) =>
                  updateConstellationVisual("starBrightness", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Visible star diameter</span>
              <output>{atlasVisuals.constellation.starDiameterPixels.toFixed(1)} px</output>
              <input
                type="range"
                min="1"
                max="12"
                step="0.1"
                value={atlasVisuals.constellation.starDiameterPixels}
                onChange={(event) =>
                  updateConstellationVisual("starDiameterPixels", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Figure-line brightness</span>
              <output>{atlasVisuals.constellation.lineBrightness.toFixed(2)}×</output>
              <input
                type="range"
                min="0"
                max="2"
                step="0.01"
                value={atlasVisuals.constellation.lineBrightness}
                onChange={(event) =>
                  updateConstellationVisual("lineBrightness", Number(event.target.value))
                }
              />
            </label>
          </section>
        ) : null}

        {groupId === "orbits" ? (
          <section className="visual-lab__tuning">
            <p className="eyebrow">ORBITS + MOTION TRAIL · LIVE</p>
            <label>
              <span>Orbit brightness</span>
              <output>{atlasVisuals.orbit.orbitBrightness.toFixed(2)}×</output>
              <input
                type="range"
                min="0"
                max="6"
                step="0.01"
                value={atlasVisuals.orbit.orbitBrightness}
                onChange={(event) =>
                  updateOrbitVisual("orbitBrightness", Number(event.target.value))
                }
              />
            </label>
            <label className="visual-lab__toggle">
              <input
                type="checkbox"
                checked={atlasVisuals.orbit.trailEnabled}
                onChange={(event) => updateOrbitVisual("trailEnabled", event.target.checked)}
              />
              <span>Motion trail</span>
            </label>
            <label>
              <span>Trail brightness</span>
              <output>{atlasVisuals.orbit.trailBrightness.toFixed(2)}×</output>
              <input
                type="range"
                min="0"
                max="2"
                step="0.01"
                value={atlasVisuals.orbit.trailBrightness}
                onChange={(event) =>
                  updateOrbitVisual("trailBrightness", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Trail length</span>
              <output>{atlasVisuals.orbit.trailLengthPercent.toFixed(0)}%</output>
              <input
                type="range"
                min="1"
                max="75"
                step="1"
                value={atlasVisuals.orbit.trailLengthPercent}
                onChange={(event) =>
                  updateOrbitVisual("trailLengthPercent", Number(event.target.value))
                }
              />
            </label>
            <label>
              <span>Trail opacity</span>
              <output>{atlasVisuals.orbit.trailOpacity.toFixed(2)}</output>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={atlasVisuals.orbit.trailOpacity}
                onChange={(event) => updateOrbitVisual("trailOpacity", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Opacity falloff</span>
              <output>{atlasVisuals.orbit.trailFade.toFixed(2)}</output>
              <input
                type="range"
                min="0.2"
                max="5"
                step="0.05"
                value={atlasVisuals.orbit.trailFade}
                onChange={(event) => updateOrbitVisual("trailFade", Number(event.target.value))}
              />
            </label>
            <label>
              <span>Conicality</span>
              <output>{Math.round(atlasVisuals.orbit.trailTaper * 100)}%</output>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={atlasVisuals.orbit.trailTaper}
                onChange={(event) => updateOrbitVisual("trailTaper", Number(event.target.value))}
              />
            </label>
          </section>
        ) : null}

        {groupId === "cosmic-backgrounds" ||
        groupId === "l3-stars" ||
        groupId === "constellations" ||
        groupId === "orbits" ? (
          <section className="visual-lab__tuning visual-lab__atlas-defaults">
            <p className="eyebrow">ATLAS DEFAULTS</p>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setAtlasVisuals(saveAtlasVisualSettings(atlasVisuals));
                setAtlasVisualsSaved(true);
              }}
            >
              {atlasVisualsSaved ? "Saved to Atlas" : "Save Atlas settings"}
            </button>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setAtlasVisualsSaved(false);
                setAtlasVisuals(getSavedAtlasVisualSettings());
              }}
            >
              Reset to saved settings
            </button>
            <button
              type="button"
              className="visual-lab__reset"
              onClick={() => {
                setAtlasVisualsSaved(false);
                setAtlasVisuals(restoreFactoryAtlasVisualSettings());
              }}
            >
              Restore factory settings
            </button>
            <p className="visual-lab__hint">
              Saving updates open Atlas tabs and becomes the default for future sessions on this
              origin.
            </p>
          </section>
        ) : null}
      </aside>
    </main>
  );
}

interface ObjectOption {
  id: string;
  name: string;
  note?: string;
}

function getGroupObjects(groupId: VisualLabGroupId): readonly ObjectOption[] {
  if (groupId === "stellar-surfaces" || groupId === "mercury-impact" || groupId === "comets")
    return [];
  if (groupId === "solar") {
    return VISUAL_LAB_SOLAR_OBJECTS.map((object) => ({ id: object.id, name: object.name }));
  }
  if (groupId === "moons") {
    return VISUAL_LAB_MOONS.map((object) => ({
      id: object.id,
      name: object.name,
      note: getSolarNavigationHostId(object.id),
    }));
  }
  if (groupId === "mass-transfer") return COMPACT_BINARY_TRANSFER_STUDIES;
  if (groupId === "exoplanet-textures") return EXOPLANET_TEXTURE_SAMPLES;
  if (groupId === "brown-dwarfs") return BROWN_DWARF_LAB_SAMPLES;
  if (groupId === "trappist") {
    return VISUAL_LAB_TRAPPIST_PLANETS.map((object) => ({
      id: object.id,
      name: object.name,
      note: `${object.radiusEarth.toFixed(2)} R⊕`,
    }));
  }
  if (groupId === "easter-egg") {
    return VISUAL_LAB_MEOWSA_OBJECTS.map((object) => ({
      id: object.id,
      name: object.name,
      note: "fictional" in object && object.fictional ? "family easter egg" : undefined,
    }));
  }
  if (groupId === "stars") {
    return VISUAL_LAB_STARS.map((object) => ({
      id: object.id,
      name: object.name,
      note:
        object.note ?? `${object.temperatureKelvin.toLocaleString()} K · ${object.radiusSolar} R☉`,
    }));
  }
  if (groupId === "milky-way") return VISUAL_LAB_MILKY_WAY_VARIANTS;
  if (groupId === "cosmic-backgrounds") return COSMIC_BACKGROUND_SAMPLES;
  if (groupId === "world-sphere") return WORLD_SPHERE_VARIANTS;
  if (groupId === "local-volume") {
    return LOCAL_VOLUME_PILOT_OBJECTS.map((object) => ({
      id: object.id,
      name: object.name,
      note: `${object.distanceMpc.toFixed(object.distanceMpc < 0.1 ? 2 : 1)} Mpc · ${object.familyLabel}`,
    }));
  }
  if (groupId === "laniakea") return VISUAL_LAB_LANIAKEA_VARIANTS;
  if (groupId === "quasars" || groupId === "cosmic-web" || groupId === "pulsars") return [];
  if (groupId === "l3-stars") {
    return [{ id: "l3-star-preview", name: "Dense L3 sample", note: "three magnitude bins" }];
  }
  if (groupId === "constellations") {
    return [{ id: "constellation-preview", name: "Orion sample", note: "L2 figure" }];
  }
  if (groupId === "orbits") {
    return [{ id: "orbit-preview", name: "Planet sample", note: "animated direction" }];
  }
  return [{ id: "sagittarius-a-star", name: "Sagittarius A*", note: "3D relativistic flow study" }];
}

function FlowSnapshotCredit({ mechanism }: { mechanism: MassTransferMechanism }) {
  const source = FLOW_REFERENCES[mechanism];
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let active = true;
    loadBinaryDensity(mechanism).then(
      () => {
        if (active) setStatus("ready");
      },
      () => {
        if (active) setStatus("error");
      },
    );
    return () => {
      active = false;
    };
  }, [mechanism]);
  if (status === "loading") return <p role="status">Loading gas snapshot…</p>;
  if (status === "error") return <p role="alert">Gas snapshot failed to load.</p>;
  return (
    <p>
      {source.description}.{" "}
      <a href={source.url} target="_blank" rel="noreferrer">
        {source.label} ↗
      </a>
    </p>
  );
}
