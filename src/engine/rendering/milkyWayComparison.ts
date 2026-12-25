import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Data3DTexture,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  PointsNodeMaterial,
  RGBAFormat,
  SRGBColorSpace,
  Sprite,
  Texture,
  TextureLoader,
  UnsignedByteType,
  Quaternion,
  Vector3,
} from "three/webgpu";
import { float, instancedBufferAttribute, materialColor } from "three/tsl";
import { createGalaxyAtlasBillboards, createGalaxyParticleLayer } from "./galaxyParticleLayer";
import { createGalaxyVolume, type GalaxyVolumeOptions } from "./galaxyVolume";

import { createGalactocentricDensityModel } from "../../features/stellar/galacticDensity";
import { getGaiaSkyApproachLod } from "./gaiaSkyApproachLod";
import {
  GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER,
  gaiaSkyBillboardToSourcePosition,
  MILKY_WAY_BAR_ANGLE_DEGREES,
} from "./milkyWayPlacement";
import { ReflectedBillboardFacing } from "./reflectedBillboardFacing";

const GALAXY_DIAMETER = GAIA_SKY_MILKY_WAY_SOURCE_DIAMETER;
const GALAXY_RADIUS_PARSECS = 16_000;
const GAIA_VOLUME_WIDTH = 200;
const GAIA_VOLUME_HEIGHT = 20;
const GAIA_VOLUME_DEPTH = 200;
const GAIA_VOLUME_BYTE_LENGTH = GAIA_VOLUME_WIDTH * GAIA_VOLUME_HEIGHT * GAIA_VOLUME_DEPTH * 4;

const GAIA_FAITHFUL_ROOT = "/assets/gaia-sky-milky-way-3.9";
const GAIA_FAITHFUL_GRID_X = 399;
const GAIA_FAITHFUL_GRID_Z = 40;
const GAIA_FAITHFUL_GRID_NEGATIVE_Y = 400;
const GAIA_FAITHFUL_TEXTURE_WIDTH = GAIA_FAITHFUL_GRID_NEGATIVE_Y;
const GAIA_FAITHFUL_TEXTURE_HEIGHT = GAIA_FAITHFUL_GRID_Z;
const GAIA_FAITHFUL_TEXTURE_DEPTH = GAIA_FAITHFUL_GRID_X;
const GAIA_FAITHFUL_VOLUME_BYTE_LENGTH =
  GAIA_FAITHFUL_GRID_X * GAIA_FAITHFUL_GRID_Z * GAIA_FAITHFUL_GRID_NEGATIVE_Y * 4;
const GAIA_FAITHFUL_EMISSIVE_URL = `${GAIA_FAITHFUL_ROOT}/volume/galaxy_emissive_rgba.raw.gz`;
const GAIA_FAITHFUL_OCCLUSIVE_URL = `${GAIA_FAITHFUL_ROOT}/volume/galaxy_occlusive_rgba.raw.gz`;
const GAIA_HIGH_ROOT = `${GAIA_FAITHFUL_ROOT}/volume/high`;
const GAIA_HIGH_GRID_X = 798;
const GAIA_HIGH_GRID_Z = 80;
const GAIA_HIGH_GRID_NEGATIVE_Y = 800;
const GAIA_HIGH_TEXTURE_WIDTH = GAIA_HIGH_GRID_NEGATIVE_Y;
const GAIA_HIGH_TEXTURE_HEIGHT = GAIA_HIGH_GRID_Z;
const GAIA_HIGH_TEXTURE_DEPTH = GAIA_HIGH_GRID_X;
const GAIA_HIGH_VOLUME_BYTE_LENGTH =
  GAIA_HIGH_GRID_X * GAIA_HIGH_GRID_Z * GAIA_HIGH_GRID_NEGATIVE_Y * 4;
const GAIA_HIGH_EMISSIVE_URL = `${GAIA_HIGH_ROOT}/galaxy_emissive_rgba.raw.gz`;
const GAIA_HIGH_OCCLUSIVE_URL = `${GAIA_HIGH_ROOT}/galaxy_occlusive_rgba.raw.gz`;
const GAIA_FAITHFUL_STARS_URL = `${GAIA_FAITHFUL_ROOT}/billboards/galaxy_Stars.dat.gz`;
const GAIA_FAITHFUL_HII_URL = `${GAIA_FAITHFUL_ROOT}/billboards/galaxy_HII.dat.gz`;
const GAIA_FAITHFUL_SPRITE_NAMES = [
  "blb-00.jpg",
  "blb-01.jpg",
  "blb-02.jpg",
  "blb-03.jpg",
  "blb-04.jpg",
  "irr-05.jpg",
  "irr-06.jpg",
  "irr-07.jpg",
  "irr-08.jpg",
  "irr-09.jpg",
  "irr-10.jpg",
] as const;

// Gaia Sky default-data v67, medium-volume metadata. The storage axes are
// galactic (X, Z, -Y), while Visual Lab presents galactic XY face-on.
const GAIA_FAITHFUL_VOLUME_BOUNDS = {
  min: [-0.680977, -0.069788, -0.684103],
  max: [0.686337, 0.066612, 0.685897],
} as const;
const GAIA_DUST_MAX_COLUMN_ALPHA = 0.06;
const GAIA_DUST_VISIBILITY_FLOOR = 0.22;
const GAIA_BILLBOARD_RANDOM_SEED = 11_447_799n;

const GAIA_EMISSIVE_URL = "/assets/gaia-sky-milky-way/galaxy_emissive_rgba.raw.gz";
const GAIA_OCCLUSIVE_URL = "/assets/gaia-sky-milky-way/galaxy_occlusive_rgba.raw.gz";
const GAIA_PARTICLE_MANIFEST_URL = "/assets/gaia-sky-milky-way-2.2/manifest.json";
const ARTISTIC_RECONSTRUCTION_URL = "/assets/milky-way-artistic/eso1339g-1280.jpg";

type GaiaSkyParticleLayerId = "stars" | "bulge" | "gas" | "hii" | "dust";

interface GaiaSkyParticleLayerManifest {
  id: GaiaSkyParticleLayerId;
  url: string;
  count: number;
  coordinateScale: number;
  color: string;
  sha256: string;
}

interface GaiaSkyParticleManifest {
  schemaVersion: number;
  sourceRadius: number;
  layers: GaiaSkyParticleLayerManifest[];
}

interface GaiaSkyFaithfulBillboardDefinition {
  url: string;
  layers: readonly number[];
  intensity: number;
  type: "star" | "hii";
}

interface GaiaSkyFaithfulBillboardLayer {
  layer: number;
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  visibility: Float32Array;
  intensity: number;
  type: "star" | "hii";
}

interface GaiaSkyFaithfulAssets {
  emissiveData: Uint8Array;
  occlusiveData: Uint8Array;
  emissiveTexture: Data3DTexture;
  occlusiveTexture: Data3DTexture;
  spriteTextures: Texture[];
  billboardLayers: GaiaSkyFaithfulBillboardLayer[];
}

interface GaiaSkyHighVolumeAssets {
  emissiveTexture: Data3DTexture;
  occlusiveTexture: Data3DTexture;
}

interface GaiaSkyBulgeParticleData {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
}

const GAIA_SKY_PARTICLE_STYLE: Readonly<
  Record<
    GaiaSkyParticleLayerId,
    { size: number; opacity: number; sprite: "star" | "cloud" | "dust"; renderOrder: number }
  >
> = {
  stars: { size: 0.105, opacity: 0.22, sprite: "star", renderOrder: 1 },
  bulge: { size: 0.13, opacity: 0.13, sprite: "cloud", renderOrder: 2 },
  gas: { size: 0.14, opacity: 0.12, sprite: "cloud", renderOrder: 3 },
  hii: { size: 0.17, opacity: 0.6, sprite: "cloud", renderOrder: 4 },
  dust: { size: 0.04, opacity: 0.015, sprite: "dust", renderOrder: 10 },
};

export interface MilkyWayComparisonVisual {
  root: Group;
  spinTarget: Group;
  textures: Texture[];
  setOpacity?: (opacity: number) => void;
  updateFacing?: (cameraQuaternion: Quaternion) => void;
}

/** The production L4 density model, only normalised into a laboratory frame. */
export function createCurrentMilkyWayComparison(): MilkyWayComparisonVisual {
  const model = createGalactocentricDensityModel();
  const positions = new Float32Array(model.positionsParsecs.length);
  const scale = GALAXY_DIAMETER / (GALAXY_RADIUS_PARSECS * 2);

  for (let index = 0; index < model.sampleCount; index += 1) {
    const offset = index * 3;
    positions[offset] = model.positionsParsecs[offset] * scale;
    positions[offset + 1] = model.positionsParsecs[offset + 1] * scale;
    positions[offset + 2] = model.positionsParsecs[offset + 2] * scale;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(model.colors, 3));
  const points = new Points(
    geometry,
    new PointsMaterial({
      size: 0.035,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(points);
  root.add(spinTarget);
  return { root, spinTarget, textures: [] };
}

/** A deliberately flat, face-on scientific artwork published by ESO. */
export function createArtisticMilkyWayComparison(): MilkyWayComparisonVisual {
  const texture = new TextureLoader().load(ARTISTIC_RECONSTRUCTION_URL);
  texture.colorSpace = SRGBColorSpace;
  const plane = new Mesh(
    new PlaneGeometry(GALAXY_DIAMETER, GALAXY_DIAMETER),
    new MeshBasicMaterial({
      map: texture,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(plane);
  root.add(spinTarget);
  return { root, spinTarget, textures: [texture] };
}

/**
 * A compact Three.js/TSL adaptation of Gaia Sky 3.9.2's coupled volume pass.
 * The official low-resolution RGBA volumes are sampled together: emissive gas
 * is integrated front-to-back while the dust volume applies Beer-Lambert
 * extinction. Gaia Sky's occupancy acceleration and depth pre-pass are omitted
 * in this small isolated comparison.
 */
export async function createGaiaSkyMilkyWayComparison(): Promise<MilkyWayComparisonVisual> {
  const [emissiveData, occlusiveData] = await Promise.all([
    loadGzipVolume(GAIA_EMISSIVE_URL),
    loadGzipVolume(GAIA_OCCLUSIVE_URL),
  ]);
  const emissiveTexture = createVolumeTexture(emissiveData);
  const occlusiveTexture = createVolumeTexture(occlusiveData);

  const volume = createGaiaSkyVolume(emissiveTexture, occlusiveTexture, {
    steps: 70,
    emissionGain: 280,
    dustGlow: 0.2,
  });
  const stellarContext = createGaiaSkyStellarContext();
  const root = new Group();
  const spinTarget = new Group();
  // Gaia Sky renders its volume together with separate STAR and HII billboard
  // datasets. A sparse sample of our shared barred-disk model stands in for
  // that context here so the isolated low-res volume retains its 26 kpc scale.
  spinTarget.add(stellarContext, volume);
  root.add(spinTarget);
  return { root, spinTarget, textures: [emissiveTexture, occlusiveTexture] };
}

/**
 * A faithful browser adaptation of Gaia Sky 3.9.2's external Milky Way view.
 * It combines the official medium emissive/dust volumes with the official
 * STAR and HII billboard datasets and texture layers. Dense dust lanes attenuate
 * billboards using a face-on projection of the same dust volume. Gaia Sky's
 * camera-dependent depth pre-pass is approximated this way because evaluating
 * an instanced position inside a WebGPU fragment shader stretches sprite quads.
 * Billboard positions preserve the source catalogue's relative geometry; the
 * comparison scene may uniformly scale the complete visual for presentation.
 */
async function loadGaiaSkyFaithfulAssets(): Promise<GaiaSkyFaithfulAssets> {
  const [emissiveData, occlusiveData, starBytes, hiiBytes] = await Promise.all([
    loadGzipVolume(GAIA_FAITHFUL_EMISSIVE_URL, GAIA_FAITHFUL_VOLUME_BYTE_LENGTH),
    loadGzipVolume(GAIA_FAITHFUL_OCCLUSIVE_URL, GAIA_FAITHFUL_VOLUME_BYTE_LENGTH),
    loadGzipBytes(GAIA_FAITHFUL_STARS_URL),
    loadGzipBytes(GAIA_FAITHFUL_HII_URL),
  ]);
  const emissiveTexture = createVolumeTexture(
    emissiveData,
    GAIA_FAITHFUL_TEXTURE_WIDTH,
    GAIA_FAITHFUL_TEXTURE_HEIGHT,
    GAIA_FAITHFUL_TEXTURE_DEPTH,
  );
  const occlusiveTexture = createVolumeTexture(
    occlusiveData,
    GAIA_FAITHFUL_TEXTURE_WIDTH,
    GAIA_FAITHFUL_TEXTURE_HEIGHT,
    GAIA_FAITHFUL_TEXTURE_DEPTH,
  );
  const spriteTextures = GAIA_FAITHFUL_SPRITE_NAMES.map((name) =>
    new TextureLoader().load(`${GAIA_FAITHFUL_ROOT}/sprites/${name}`),
  );
  const billboardLayers = [
    ...parseGaiaSkyFaithfulBillboards(starBytes, occlusiveData, {
      url: GAIA_FAITHFUL_STARS_URL,
      layers: [0, 1, 2],
      intensity: 2,
      type: "star",
    }),
    ...parseGaiaSkyFaithfulBillboards(hiiBytes, occlusiveData, {
      url: GAIA_FAITHFUL_HII_URL,
      layers: [2, 3, 4, 5, 6, 9, 10],
      intensity: 0.36,
      type: "hii",
    }),
  ];

  return {
    emissiveData,
    occlusiveData,
    emissiveTexture,
    occlusiveTexture,
    spriteTextures,
    billboardLayers,
  };
}

async function loadGaiaSkyHighVolumeAssets(): Promise<GaiaSkyHighVolumeAssets> {
  const [emissiveData, occlusiveData] = await Promise.all([
    loadGzipVolume(GAIA_HIGH_EMISSIVE_URL, GAIA_HIGH_VOLUME_BYTE_LENGTH),
    loadGzipVolume(GAIA_HIGH_OCCLUSIVE_URL, GAIA_HIGH_VOLUME_BYTE_LENGTH),
  ]);
  return {
    emissiveTexture: createVolumeTexture(
      emissiveData,
      GAIA_HIGH_TEXTURE_WIDTH,
      GAIA_HIGH_TEXTURE_HEIGHT,
      GAIA_HIGH_TEXTURE_DEPTH,
    ),
    occlusiveTexture: createVolumeTexture(
      occlusiveData,
      GAIA_HIGH_TEXTURE_WIDTH,
      GAIA_HIGH_TEXTURE_HEIGHT,
      GAIA_HIGH_TEXTURE_DEPTH,
    ),
  };
}

function createGaiaSkyFaithfulVisual(
  assets: GaiaSkyFaithfulAssets,
  ownsSharedTextures: boolean,
): MilkyWayComparisonVisual {
  const { emissiveTexture, occlusiveTexture, spriteTextures, billboardLayers } = assets;

  const volume = createGaiaSkyVolume(emissiveTexture, occlusiveTexture, {
    // Match Gaia Sky's reference sample count. Reading the raw C-order storage
    // with its actual texture strides avoids the false horizontal bands that
    // extra ray samples previously amplified.
    steps: 110,
    // Gaia Sky applies EXPOSURE=20 before its HDR/half-resolution composite.
    // Visual Lab renders straight to an SDR canvas, so the equivalent display
    // gain must also compensate for that missing post-process stage.
    emissionGain: 160,
    dustGlow: 0.2,
    jitter: false,
    depthTest: false,
    textureAxes: "negative-y-z-x",
  });
  volume.renderOrder = 1;

  const billboards = billboardLayers.map((layer) =>
    createGaiaSkyFaithfulBillboardLayer(layer, spriteTextures[layer.layer]),
  );
  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(volume, ...billboards);
  root.add(spinTarget);
  return {
    root,
    spinTarget,
    textures: ownsSharedTextures ? [emissiveTexture, occlusiveTexture, ...spriteTextures] : [],
  };
}

/** Standalone constructor retained for isolated tests and future callers. */
export async function createGaiaSkyFaithfulMilkyWayComparison(): Promise<MilkyWayComparisonVisual> {
  return createGaiaSkyFaithfulVisual(await loadGaiaSkyFaithfulAssets(), true);
}

/**
 * Loads Gaia Sky 3.9's medium assets once and builds three views from them.
 * The faithful view keeps the cheaper fixed source planes, while the close-up
 * view adds a high-resolution emission haze and camera-facing STAR/H II
 * sprites. The bulge study adds Gaia Sky's separately distributed 2.2 bulge
 * particles as a disclosed, tunable triaxial component. The first two views
 * are deliberately shaped like a future far/near LOD set.
 */
export async function createGaiaSky39MilkyWayComparisonSet(): Promise<
  readonly [MilkyWayComparisonVisual, MilkyWayComparisonVisual, MilkyWayComparisonVisual]
> {
  const assets = await loadGaiaSkyFaithfulAssets();
  const bulgeData = await loadGaiaSkyBulgeParticles(assets.occlusiveData);
  const faithful = createGaiaSkyFaithfulVisual(assets, true);
  const hazeTexture = createGaiaSkyFaithfulHazeTexture(assets.emissiveData, assets.occlusiveData);
  const closeUp = createGaiaSkyCloseUpVisual(assets, hazeTexture, [], [hazeTexture]);
  const bulgeTexture = createParticleSprite();
  const bulge = createGaiaSkyBulgeLayer(bulgeData, bulgeTexture);
  const bulgeStudy = createGaiaSkyCloseUpVisual(
    assets,
    hazeTexture,
    [bulge],
    [bulgeTexture],
    "instanced-sprites",
    true,
  );

  return [faithful, closeUp, bulgeStudy] as const;
}

/** The selected Gaia Sky + triaxial bulge treatment for the production atlas. */
export async function createGaiaSkyBulgeMilkyWayVisual(): Promise<MilkyWayComparisonVisual> {
  const assets = await loadGaiaSkyFaithfulAssets();
  const bulgeData = await loadGaiaSkyBulgeParticles(assets.occlusiveData);
  const hazeTexture = createGaiaSkyFaithfulHazeTexture(assets.emissiveData, assets.occlusiveData);
  const bulgeTexture = createParticleSprite();
  const bulge = createGaiaSkyAtlasBulgeLayer(bulgeData, bulgeTexture);
  return createGaiaSkyCloseUpVisual(
    assets,
    hazeTexture,
    [bulge],
    [
      assets.emissiveTexture,
      assets.occlusiveTexture,
      ...assets.spriteTextures,
      hazeTexture,
      bulgeTexture,
    ],
    "atlas-planes",
    true,
  );
}

function createGaiaSkyCloseUpVisual(
  assets: GaiaSkyFaithfulAssets,
  hazeTexture: Texture,
  extraLayers: Array<Sprite | Points | InstancedMesh>,
  ownedTextures: Texture[],
  billboardMode: "instanced-sprites" | "atlas-planes" = "instanced-sprites",
  highVolumeLod = false,
): MilkyWayComparisonVisual {
  const volume = createGaiaSkyVolume(assets.emissiveTexture, assets.occlusiveTexture, {
    steps: 110,
    emissionGain: 160,
    dustGlow: 0.2,
    jitter: false,
    depthTest: false,
    textureAxes: "negative-y-z-x",
  });
  volume.renderOrder = 1;

  const haze = new Mesh(
    new PlaneGeometry(GALAXY_DIAMETER, GALAXY_DIAMETER),
    new MeshBasicMaterial({
      map: hazeTexture,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  haze.position.z = GALAXY_DIAMETER * 0.006;
  haze.renderOrder = 2;

  const billboards = assets.billboardLayers.map((layer) =>
    billboardMode === "atlas-planes"
      ? createGaiaSkyFaithfulBillboardLayer(layer, assets.spriteTextures[layer.layer])
      : createGaiaSkyCameraFacingBillboardLayer(layer, assets.spriteTextures[layer.layer]),
  );
  const nearStructureLayers = [
    createGaiaSkyNearStructureLayer(assets.billboardLayers, "star"),
    createGaiaSkyNearStructureLayer(assets.billboardLayers, "hii"),
  ];
  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(volume, haze, ...billboards, ...nearStructureLayers, ...extraLayers);
  root.add(spinTarget);
  const billboardOpacityTargets = billboards.map((object) => ({
    material: Array.isArray(object.material) ? object.material[0] : object.material,
    opacity: Array.isArray(object.material) ? object.material[0].opacity : object.material.opacity,
  }));
  const extraOpacityTargets = extraLayers.map((object) => ({
    material: Array.isArray(object.material) ? object.material[0] : object.material,
    opacity: Array.isArray(object.material) ? object.material[0].opacity : object.material.opacity,
  }));
  const nearStructureOpacityTargets = nearStructureLayers.map((object) => ({
    material: object.material,
    opacity: object.material.opacity,
  }));
  const atlasPlaneMode = billboardMode === "atlas-planes";
  const localFacingQuaternion = new Quaternion();
  const reflectedBillboardFacing = new ReflectedBillboardFacing();
  const cameraWorldPosition = new Vector3();
  const volumeWorldPosition = new Vector3();
  const volumeWorldScale = new Vector3();
  let displayOpacity = 1;
  let approachLod = getGaiaSkyApproachLod(1);
  let highVolume: ReturnType<typeof createGaiaSkyVolume> | undefined;
  let highVolumeState: "disabled" | "idle" | "loading" | "ready" | "failed" =
    highVolumeLod && canUseGaiaSkyHighVolume() ? "idle" : "disabled";
  let highReadyStartedAt = 0;
  let highReadyBlend = 0;
  root.userData.highVolumeLod = highVolumeState;
  const applyAppearance = () => {
    const setVolumeOpacity = volume.userData.setOpacity as ((value: number) => void) | undefined;
    const highVolumeWeight = highVolume ? approachLod.highVolumeWeight * highReadyBlend : 0;
    // FlightLab already supplies a full-sky stellar reconstruction behind
    // this object. Keep the same Gaia Sky structures but lower only the two
    // integrated-light layers so their central overlap does not clip white.
    setVolumeOpacity?.(
      displayOpacity *
        (atlasPlaneMode ? 0.42 : 1) *
        approachLod.volumeOpacityScale *
        (1 - highVolumeWeight),
    );
    const setHighVolumeOpacity = highVolume?.userData.setOpacity as
      ((value: number) => void) | undefined;
    setHighVolumeOpacity?.(
      displayOpacity *
        (atlasPlaneMode ? 0.42 : 1) *
        approachLod.volumeOpacityScale *
        highVolumeWeight,
    );
    haze.material.opacity =
      0.26 * displayOpacity * (atlasPlaneMode ? 0.3 : 1) * approachLod.hazeOpacityScale;
    for (const target of billboardOpacityTargets) {
      target.material.opacity = target.opacity * displayOpacity * approachLod.billboardOpacityScale;
    }
    for (const target of nearStructureOpacityTargets) {
      target.material.opacity =
        target.opacity * displayOpacity * approachLod.nearStructureOpacityScale;
    }
    for (const target of extraOpacityTargets) {
      target.material.opacity = target.opacity * displayOpacity * approachLod.bulgeOpacityScale;
    }
  };
  const requestHighVolume = () => {
    if (highVolumeState !== "idle") return;
    highVolumeState = "loading";
    root.userData.highVolumeLod = highVolumeState;
    void loadGaiaSkyHighVolumeAssets()
      .then((highAssets) => {
        highVolume = createGaiaSkyVolume(highAssets.emissiveTexture, highAssets.occlusiveTexture, {
          // Gaia Sky's own high-quality preset uses 90 ray samples. Spatial
          // resolution comes from the doubled 800-voxel grid, not from
          // oversampling the medium texture again.
          steps: 90,
          emissionGain: 160,
          dustGlow: 0.2,
          jitter: false,
          depthTest: false,
          textureAxes: "negative-y-z-x",
        });
        highVolume.renderOrder = 1;
        spinTarget.add(highVolume);
        ownedTextures.push(highAssets.emissiveTexture, highAssets.occlusiveTexture);
        highVolumeState = "ready";
        root.userData.highVolumeLod = highVolumeState;
        highReadyStartedAt = performance.now();
        highReadyBlend = 0;
        applyAppearance();
      })
      .catch((error) => {
        highVolumeState = "failed";
        root.userData.highVolumeLod = highVolumeState;
        console.warn("Gaia Sky high Milky Way volume failed to load; keeping medium LOD.", error);
      });
  };
  const applyApproachLod = (distanceInGalaxyDiameters: number) => {
    const nextLod = getGaiaSkyApproachLod(distanceInGalaxyDiameters);
    if (nextLod.highVolumeRequested) requestHighVolume();
    const largestChange = Math.max(
      Math.abs(nextLod.hazeOpacityScale - approachLod.hazeOpacityScale),
      Math.abs(nextLod.billboardOpacityScale - approachLod.billboardOpacityScale),
      Math.abs(nextLod.starBillboardScale - approachLod.starBillboardScale),
      Math.abs(nextLod.hiiBillboardScale - approachLod.hiiBillboardScale),
      Math.abs(nextLod.nearStructureOpacityScale - approachLod.nearStructureOpacityScale),
      Math.abs(nextLod.highVolumeWeight - approachLod.highVolumeWeight),
    );
    // Rebuilding the atlas-plane matrices is comparatively expensive. A one
    // percent LOD step is visually continuous while avoiding work every frame.
    if (largestChange < 0.01) return;
    approachLod = nextLod;
    for (let index = 0; index < billboards.length; index += 1) {
      const object = billboards[index];
      const layer = assets.billboardLayers[index];
      const setDetailFactor = object.userData.setDetailFactor as
        ((factor: number) => void) | undefined;
      setDetailFactor?.(
        layer.type === "star" ? approachLod.starBillboardScale : approachLod.hiiBillboardScale,
      );
    }
    applyAppearance();
  };
  volume.onBeforeRender = (_renderer, _scene, camera) => {
    camera.getWorldPosition(cameraWorldPosition);
    volume.getWorldPosition(volumeWorldPosition);
    volume.getWorldScale(volumeWorldScale);
    const displayedDiameter = Math.max(Math.abs(volumeWorldScale.x), Math.abs(volumeWorldScale.y));
    applyApproachLod(
      displayedDiameter > 0
        ? cameraWorldPosition.distanceTo(volumeWorldPosition) / displayedDiameter
        : 1,
    );
    if (highVolumeState === "ready" && highReadyBlend < 1) {
      const nextBlend = Math.min(1, Math.max(0, (performance.now() - highReadyStartedAt) / 900));
      if (nextBlend - highReadyBlend >= 0.01 || nextBlend === 1) {
        highReadyBlend = nextBlend;
        applyAppearance();
      }
    }
  };
  return {
    root,
    spinTarget,
    // The faithful sibling owns the shared volume and official sprite textures.
    textures: ownedTextures,
    setOpacity: (opacity) => {
      displayOpacity = Math.min(1, Math.max(0, opacity));
      applyAppearance();
    },
    updateFacing: atlasPlaneMode
      ? (cameraQuaternion) => {
          spinTarget.updateWorldMatrix(true, false);
          reflectedBillboardFacing.getLocalQuaternion(
            spinTarget.matrixWorld,
            cameraQuaternion,
            localFacingQuaternion,
          );
          for (const object of [...billboards, ...extraLayers]) {
            const setFacingQuaternion = object.userData.setFacingQuaternion as
              ((quaternion: Quaternion) => void) | undefined;
            setFacingQuaternion?.(localFacingQuaternion);
          }
        }
      : undefined,
  };
}

function canUseGaiaSkyHighVolume() {
  if (typeof navigator === "undefined") return false;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  // The two RGBA8 high volumes occupy about 390 MiB on the CPU and another
  // 390 MiB after upload. Chromium rounds deviceMemory down and caps it at 8,
  // so 8 is the strongest signal the API can provide. Browsers which do not
  // expose the hint are allowed to try and retain the medium fallback.
  return memory == null || memory >= 8;
}

/**
 * Keeps the scientific Gaia Sky treatment intact and adds only a blurred
 * face-on integration of its own emissive field. This isolates the visual
 * contribution of broad unresolved-light haze from the denser hybrid model.
 */
export async function createGaiaSkyHazeMilkyWayComparison(): Promise<MilkyWayComparisonVisual> {
  const [emissiveData, occlusiveData] = await Promise.all([
    loadGzipVolume(GAIA_EMISSIVE_URL),
    loadGzipVolume(GAIA_OCCLUSIVE_URL),
  ]);
  const emissiveTexture = createVolumeTexture(emissiveData);
  const occlusiveTexture = createVolumeTexture(occlusiveData);
  const hazeTexture = createGaiaSkyHazeTexture(emissiveData, occlusiveData);

  const volume = createGaiaSkyVolume(emissiveTexture, occlusiveTexture, {
    steps: 70,
    emissionGain: 280,
    dustGlow: 0.2,
  });
  volume.renderOrder = 1;
  const haze = new Mesh(
    new PlaneGeometry(GALAXY_DIAMETER, GALAXY_DIAMETER),
    new MeshBasicMaterial({
      map: hazeTexture,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  haze.position.z = GALAXY_DIAMETER * 0.006;
  haze.renderOrder = 2;
  const stellarContext = createGaiaSkyStellarContext();
  stellarContext.renderOrder = 3;

  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(volume, haze, stellarContext);
  root.add(spinTarget);
  return {
    root,
    spinTarget,
    textures: [emissiveTexture, occlusiveTexture, hazeTexture],
  };
}

/**
 * A presentation-oriented Gaia DR3 hybrid: the same dust-aware volume used by
 * Gaia Sky supplies the geometry, while a face-on integration of that volume
 * adds the continuous unresolved starlight that an external observer would
 * see. A denser but subordinate particle layer keeps individual bright stars
 * legible without redefining the spiral structure.
 */
export async function createGaiaDr3HybridMilkyWayComparison(): Promise<MilkyWayComparisonVisual> {
  const [emissiveData, occlusiveData] = await Promise.all([
    loadGzipVolume(GAIA_EMISSIVE_URL),
    loadGzipVolume(GAIA_OCCLUSIVE_URL),
  ]);
  const emissiveTexture = createVolumeTexture(emissiveData);
  const occlusiveTexture = createVolumeTexture(occlusiveData);
  const { emissive: projectionTexture, dust: dustTexture } = createGaiaSkyProjectionTextures(
    emissiveData,
    occlusiveData,
  );

  const volume = createGaiaSkyVolume(emissiveTexture, occlusiveTexture, {
    steps: 92,
    emissionGain: 180,
    dustGlow: 0.03,
  });
  volume.renderOrder = 1;

  const diffuseDisk = new Mesh(
    new PlaneGeometry(GALAXY_DIAMETER, GALAXY_DIAMETER),
    new MeshBasicMaterial({
      map: projectionTexture,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  diffuseDisk.position.z = GALAXY_DIAMETER * 0.006;
  diffuseDisk.renderOrder = 2;

  const stellarContext = createGaiaSkyStellarContext(70_000, 0.022, 0.18);
  stellarContext.renderOrder = 3;
  const dustDisk = new Mesh(
    new PlaneGeometry(GALAXY_DIAMETER, GALAXY_DIAMETER),
    new MeshBasicMaterial({
      map: dustTexture,
      transparent: true,
      opacity: 0.86,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
      toneMapped: false,
    }),
  );
  dustDisk.position.z = GALAXY_DIAMETER * 0.012;
  dustDisk.renderOrder = 4;
  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(volume, diffuseDisk, stellarContext, dustDisk);
  root.add(spinTarget);
  return {
    root,
    spinTarget,
    textures: [emissiveTexture, occlusiveTexture, projectionTexture, dustTexture],
  };
}

/**
 * Reconstructs Gaia Sky 2.2.0's older billboard-based Milky Way from the five
 * official position channels. The original per-particle dither shaders are not
 * copied; compact radial sprites reproduce their exterior-view appearance.
 */
export async function createGaiaSkyParticleMilkyWayComparison(): Promise<MilkyWayComparisonVisual> {
  const manifest = await loadGaiaSkyParticleManifest();

  const cloudTexture = createParticleSprite();
  const layers = await Promise.all(
    manifest.layers.map(async (definition) => {
      const style = GAIA_SKY_PARTICLE_STYLE[definition.id];
      if (!style) throw new Error(`Unsupported Gaia Sky particle layer: ${definition.id}`);
      const bytes = await loadGzipBytes(definition.url);
      const expectedBytes = definition.count * 3 * Int16Array.BYTES_PER_ELEMENT;
      if (bytes.byteLength !== expectedBytes) {
        throw new Error(
          `Unexpected ${definition.id} layer size: ${bytes.byteLength}; expected ${expectedBytes}`,
        );
      }
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const positions = new Float32Array(definition.count * 3);
      const displayScale = GALAXY_DIAMETER / (manifest.sourceRadius * 2);
      for (let index = 0; index < positions.length; index += 1) {
        positions[index] =
          view.getInt16(index * 2, true) * definition.coordinateScale * displayScale;
      }
      if (style.sprite !== "dust") {
        const material = new PointsNodeMaterial({
          color: definition.color,
          map: cloudTexture,
          sizeAttenuation: true,
          transparent: true,
          opacity: style.opacity,
          alphaTest: 0.012,
          depthTest: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        });
        // three@0.186.1 does not propagate the instanced flag when the TSL
        // helper receives a bare typed array. Passing the concrete attribute
        // prevents the four sprite vertices from reading four star positions
        // and stretching each billboard into a long triangle.
        const positionAttribute = new InstancedBufferAttribute(positions, 3);
        material.positionNode = instancedBufferAttribute(positionAttribute, "vec3");
        material.sizeNode = float(style.size);
        const sprites = new Sprite(material);
        sprites.count = definition.count;
        sprites.renderOrder = style.renderOrder;
        sprites.frustumCulled = false;
        return sprites;
      }

      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      const points = new Points(
        geometry,
        new PointsMaterial({
          color: definition.color,
          size: style.size,
          sizeAttenuation: true,
          transparent: true,
          opacity: style.opacity,
          depthTest: style.sprite !== "dust",
          depthWrite: false,
          blending: style.sprite === "dust" ? NormalBlending : AdditiveBlending,
          toneMapped: false,
        }),
      );
      points.renderOrder = style.renderOrder;
      return points;
    }),
  );

  const root = new Group();
  const spinTarget = new Group();
  spinTarget.add(...layers);
  root.add(spinTarget);
  return { root, spinTarget, textures: [cloudTexture] };
}

async function loadGaiaSkyParticleManifest() {
  const response = await fetch(GAIA_PARTICLE_MANIFEST_URL);
  if (!response.ok)
    throw new Error(`Could not load Gaia Sky particle manifest: ${response.status}`);
  const manifest = (await response.json()) as GaiaSkyParticleManifest;
  if (manifest.schemaVersion !== 1 || !(manifest.sourceRadius > 0)) {
    throw new Error("Unsupported Gaia Sky particle manifest");
  }
  return manifest;
}

async function loadGaiaSkyBulgeParticles(dustData: Uint8Array): Promise<GaiaSkyBulgeParticleData> {
  const manifest = await loadGaiaSkyParticleManifest();
  const definition = manifest.layers.find((layer) => layer.id === "bulge");
  if (!definition) throw new Error("Gaia Sky particle manifest has no bulge layer");
  const bytes = await loadGzipBytes(definition.url);
  const expectedBytes = definition.count * 3 * Int16Array.BYTES_PER_ELEMENT;
  if (bytes.byteLength !== expectedBytes) {
    throw new Error(
      `Unexpected Gaia Sky bulge size: ${bytes.byteLength}; expected ${expectedBytes}`,
    );
  }

  const source = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const positions = new Float32Array(definition.count * 3);
  const colors = new Float32Array(definition.count * 3);
  const sizes = new Float32Array(definition.count);
  const displayScale = GALAXY_DIAMETER / (manifest.sourceRadius * 2);
  const mediumRadius = Math.max(
    Math.abs(GAIA_FAITHFUL_VOLUME_BOUNDS.min[0]),
    Math.abs(GAIA_FAITHFUL_VOLUME_BOUNDS.max[0]),
    Math.abs(GAIA_FAITHFUL_VOLUME_BOUNDS.min[2]),
    Math.abs(GAIA_FAITHFUL_VOLUME_BOUNDS.max[2]),
  );
  const sourceToMediumScale = mediumRadius / manifest.sourceRadius;
  // Gaia Sky maps raw +Y opposite positive Galactic longitude. With the
  // documented source-axis reflection, this angle puts the bar's near end at
  // positive longitude, matching the observed 27 +/- 2 degree orientation.
  const barAngle = (MILKY_WAY_BAR_ANGLE_DEGREES * Math.PI) / 180;
  const cosine = Math.cos(barAngle);
  const sine = Math.sin(barAngle);

  for (let index = 0; index < definition.count; index += 1) {
    const offset = index * 3;
    const sourceX = source.getInt16(offset * 2, true) * definition.coordinateScale;
    const sourceY = source.getInt16((offset + 1) * 2, true) * definition.coordinateScale;
    const sourceZ = source.getInt16((offset + 2) * 2, true) * definition.coordinateScale;

    // The official 2.2 bulge cloud is almost axisymmetric. A controlled
    // triaxial transform makes the Milky Way's barred/boxy morphology legible
    // without inventing particles; it preserves the source cloud's density
    // ordering while making the documented presentation transform explicit.
    const major = sourceX * 2.2;
    const minor = sourceY * 0.65;
    const transformedX = major * cosine - minor * sine;
    const transformedY = major * sine + minor * cosine;
    const transformedZ = sourceZ * 1.55;
    positions[offset] = transformedX * displayScale;
    positions[offset + 1] = transformedY * displayScale;
    positions[offset + 2] = transformedZ * displayScale;

    const mediumX = transformedX * sourceToMediumScale;
    const mediumY = transformedY * sourceToMediumScale;
    const dustVisibility = sampleGaiaSkyFaceOnDustVisibility(mediumX, mediumY, dustData);
    const ellipticalRadius = Math.hypot(sourceX / 0.58, sourceY / 0.52, sourceZ / 0.24);
    const centerWeight = Math.max(0, 1 - ellipticalRadius);
    // The base volume already contains the smooth central bulge. Keep this
    // official particle layer as a faint structural accent, weighted toward
    // the bar wings, rather than counting the bright core twice.
    const wingWeight = 0.18 + Math.min(1, ellipticalRadius / 0.8) * 0.72;
    colors[offset] = 0.82 * wingWeight * dustVisibility;
    colors[offset + 1] = 0.48 * wingWeight * dustVisibility;
    colors[offset + 2] = 0.24 * wingWeight * dustVisibility;
    sizes[index] = 0.13 + (1 - centerWeight) * 0.05;
  }

  return { positions, colors, sizes };
}

function createGaiaSkyBulgeLayer(data: GaiaSkyBulgeParticleData, texture: Texture) {
  const positionAttribute = new InstancedBufferAttribute(data.positions, 3);
  const colorAttribute = new InstancedBufferAttribute(data.colors, 3);
  const sizeAttribute = new InstancedBufferAttribute(data.sizes, 1);
  const material = new PointsNodeMaterial({
    map: texture,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.05,
    alphaTest: 0.006,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  material.positionNode = instancedBufferAttribute(positionAttribute, "vec3");
  material.sizeNode = instancedBufferAttribute(sizeAttribute, "float");
  material.colorNode = materialColor.mul(instancedBufferAttribute(colorAttribute, "vec3"));

  const sprites = new Sprite(material);
  sprites.count = data.sizes.length;
  sprites.frustumCulled = false;
  sprites.renderOrder = 5;
  return sprites;
}

/**
 * FlightLab keeps logarithmic depth enabled across Solar-System-to-galaxy
 * scales. A Sprite with instanced positionNode data is not stable in that
 * pipeline, so the production atlas uses the same source cloud as instanced
 * camera-facing planes. No positions or colours are resampled.
 */
function createGaiaSkyAtlasBulgeLayer(data: GaiaSkyBulgeParticleData, texture: Texture) {
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.05,
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const planes = new InstancedMesh(new PlaneGeometry(1, 1), material, data.sizes.length);
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const color = new Color();
  const appliedRotation = new Quaternion();
  const writeMatrices = (rotation: Quaternion) => {
    appliedRotation.copy(rotation);
    for (let index = 0; index < data.sizes.length; index += 1) {
      const offset = index * 3;
      position.set(data.positions[offset], data.positions[offset + 1], data.positions[offset + 2]);
      scale.setScalar(data.sizes[index]);
      color.setRGB(data.colors[offset], data.colors[offset + 1], data.colors[offset + 2]);
      matrix.compose(position, appliedRotation, scale);
      planes.setMatrixAt(index, matrix);
      planes.setColorAt(index, color);
    }
    planes.instanceMatrix.needsUpdate = true;
    if (planes.instanceColor) planes.instanceColor.needsUpdate = true;
  };
  writeMatrices(appliedRotation.identity());
  planes.instanceMatrix.setUsage(DynamicDrawUsage);
  planes.userData.setFacingQuaternion = (rotation: Quaternion) => {
    if (Math.abs(appliedRotation.dot(rotation)) > 0.999999) return;
    writeMatrices(rotation);
  };
  planes.frustumCulled = false;
  planes.renderOrder = 5;
  return planes;
}

function createGaiaSkyVolume(
  emissiveTexture: Data3DTexture,
  occlusiveTexture: Data3DTexture,
  options: Omit<GalaxyVolumeOptions, "diameter" | "depthRatio">,
) {
  return createGalaxyVolume(emissiveTexture, occlusiveTexture, {
    ...options,
    diameter: GALAXY_DIAMETER,
    depthRatio: 0.1,
  });
}

function createGaiaSkyProjectionTextures(emissive: Uint8Array, occlusive: Uint8Array) {
  const pixels = createGaiaSkyProjectionPixels(emissive, occlusive);
  return {
    emissive: createProjectionTexture(pixels.emissive),
    dust: createProjectionTexture(pixels.dust),
  };
}

function createGaiaSkyProjectionPixels(emissive: Uint8Array, occlusive: Uint8Array) {
  const emissivePixels = new Uint8Array(GAIA_VOLUME_WIDTH * GAIA_VOLUME_DEPTH * 4);
  const dustPixels = new Uint8Array(GAIA_VOLUME_WIDTH * GAIA_VOLUME_DEPTH * 4);
  for (let z = 0; z < GAIA_VOLUME_DEPTH; z += 1) {
    for (let x = 0; x < GAIA_VOLUME_WIDTH; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let transmittance = 1;
      let opticalDepth = 0;

      for (let y = GAIA_VOLUME_HEIGHT - 1; y >= 0; y -= 1) {
        const sourceOffset = ((z * GAIA_VOLUME_HEIGHT + y) * GAIA_VOLUME_WIDTH + x) * 4;
        const emissionAlpha = emissive[sourceOffset + 3] / 255;
        const emissionWeight = emissionAlpha * transmittance;
        red += (emissive[sourceOffset] / 255) * emissionWeight;
        green += (emissive[sourceOffset + 1] / 255) * emissionWeight;
        blue += (emissive[sourceOffset + 2] / 255) * emissionWeight;

        const dustAlpha = occlusive[sourceOffset + 3] / 255;
        opticalDepth += dustAlpha * 14;
        transmittance = Math.exp(-opticalDepth);
      }

      const exposure = 3.2;
      const mappedRed = 1 - Math.exp(-red * exposure);
      const mappedGreen = 1 - Math.exp(-green * exposure);
      const mappedBlue = 1 - Math.exp(-blue * exposure);
      const luminance = mappedRed * 0.2126 + mappedGreen * 0.7152 + mappedBlue * 0.0722;
      const targetOffset = ((GAIA_VOLUME_DEPTH - 1 - z) * GAIA_VOLUME_WIDTH + x) * 4;
      const normalizedX = (x + 0.5) / GAIA_VOLUME_WIDTH - 0.5;
      const normalizedZ = (z + 0.5) / GAIA_VOLUME_DEPTH - 0.5;
      const radius = Math.hypot(normalizedX, normalizedZ) * 2;
      const warmCore = Math.max(0, 1 - radius / 0.34);
      emissivePixels[targetOffset] = Math.round(
        Math.min(1, mappedRed * (1.02 + warmCore * 0.28)) * 255,
      );
      emissivePixels[targetOffset + 1] = Math.round(
        Math.min(1, mappedGreen * (1.01 + warmCore * 0.08)) * 255,
      );
      emissivePixels[targetOffset + 2] = Math.round(
        Math.min(1, mappedBlue * (1.12 - warmCore * 0.2)) * 255,
      );
      emissivePixels[targetOffset + 3] = Math.round(Math.min(1, luminance * 1.35) * 255);

      const dustOpacity = Math.min(0.82, 1 - Math.exp(-opticalDepth * 0.8));
      dustPixels[targetOffset] = 7;
      dustPixels[targetOffset + 1] = 4;
      dustPixels[targetOffset + 2] = 13;
      dustPixels[targetOffset + 3] = Math.round(dustOpacity * 255);
    }
  }

  return {
    emissive: emissivePixels,
    dust: dustPixels,
  };
}

function createGaiaSkyHazeTexture(emissive: Uint8Array, occlusive: Uint8Array) {
  const projection = createGaiaSkyProjectionPixels(emissive, occlusive).emissive;
  const source = document.createElement("canvas");
  source.width = GAIA_VOLUME_WIDTH;
  source.height = GAIA_VOLUME_DEPTH;
  const sourceContext = source.getContext("2d");
  if (!sourceContext) throw new Error("Could not create Gaia Sky haze source");
  const image = new ImageData(
    new Uint8ClampedArray(projection),
    GAIA_VOLUME_WIDTH,
    GAIA_VOLUME_DEPTH,
  );
  sourceContext.putImageData(image, 0, 0);

  const canvas = document.createElement("canvas");
  canvas.width = GAIA_VOLUME_WIDTH;
  canvas.height = GAIA_VOLUME_DEPTH;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create Gaia Sky haze texture");
  context.filter = "blur(3px)";
  context.drawImage(source, 0, 0);

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGaiaSkyFaithfulHazeTexture(emissive: Uint8Array, occlusive: Uint8Array) {
  const width = GAIA_FAITHFUL_GRID_X;
  const height = GAIA_FAITHFUL_GRID_NEGATIVE_Y;
  const projection = new Uint8Array(width * height * 4);

  for (let negativeYIndex = 0; negativeYIndex < height; negativeYIndex += 1) {
    for (let xIndex = 0; xIndex < width; xIndex += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let transmittance = 1;
      let opticalDepth = 0;

      for (let zIndex = GAIA_FAITHFUL_GRID_Z - 1; zIndex >= 0; zIndex -= 1) {
        const sourceOffset =
          ((xIndex * GAIA_FAITHFUL_GRID_Z + zIndex) * GAIA_FAITHFUL_GRID_NEGATIVE_Y +
            negativeYIndex) *
          4;
        const emissionAlpha = emissive[sourceOffset + 3] / 255;
        const emissionWeight = emissionAlpha * transmittance;
        red += (emissive[sourceOffset] / 255) * emissionWeight;
        green += (emissive[sourceOffset + 1] / 255) * emissionWeight;
        blue += (emissive[sourceOffset + 2] / 255) * emissionWeight;

        opticalDepth += (occlusive[sourceOffset + 3] / 255) * 14;
        transmittance = Math.exp(-opticalDepth);
      }

      const exposure = 4.2;
      const mappedRed = 1 - Math.exp(-red * exposure);
      const mappedGreen = 1 - Math.exp(-green * exposure);
      const mappedBlue = 1 - Math.exp(-blue * exposure);
      const luminance = mappedRed * 0.2126 + mappedGreen * 0.7152 + mappedBlue * 0.0722;
      const targetOffset = ((height - 1 - negativeYIndex) * width + xIndex) * 4;
      const radius =
        Math.hypot((xIndex + 0.5) / width - 0.5, (negativeYIndex + 0.5) / height - 0.5) * 2;
      const warmCore = Math.max(0, 1 - radius / 0.34);
      projection[targetOffset] = Math.round(
        Math.min(1, mappedRed * (1.02 + warmCore * 0.28)) * 255,
      );
      projection[targetOffset + 1] = Math.round(
        Math.min(1, mappedGreen * (1.01 + warmCore * 0.08)) * 255,
      );
      projection[targetOffset + 2] = Math.round(
        Math.min(1, mappedBlue * (1.12 - warmCore * 0.2)) * 255,
      );
      projection[targetOffset + 3] = Math.round(Math.min(1, luminance * 1.4) * 255);
    }
  }

  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const sourceContext = source.getContext("2d");
  if (!sourceContext) throw new Error("Could not create Gaia Sky medium haze source");
  sourceContext.putImageData(new ImageData(new Uint8ClampedArray(projection), width, height), 0, 0);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create Gaia Sky medium haze texture");
  context.filter = "blur(4px)";
  context.drawImage(source, 0, 0);

  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createProjectionTexture(pixels: Uint8Array) {
  const texture = new DataTexture(pixels, GAIA_VOLUME_WIDTH, GAIA_VOLUME_DEPTH, RGBAFormat);
  texture.type = UnsignedByteType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGaiaSkyStellarContext(sampleCount = 9_000, size = 0.019, opacity = 0.34) {
  const model = createGalactocentricDensityModel(sampleCount);
  const positions = new Float32Array(model.positionsParsecs.length);
  const scale = GALAXY_DIAMETER / (GALAXY_RADIUS_PARSECS * 2);
  for (let index = 0; index < model.sampleCount; index += 1) {
    const offset = index * 3;
    positions[offset] = model.positionsParsecs[offset] * scale;
    positions[offset + 1] = model.positionsParsecs[offset + 1] * scale;
    positions[offset + 2] = model.positionsParsecs[offset + 2] * scale;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(model.colors, 3));
  return new Points(
    geometry,
    new PointsMaterial({
      size,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
}

/**
 * A compact near-field representation of Gaia Sky's official STAR/H II
 * catalogue. It reuses the exact billboard positions and colours, but drops
 * the broad photographic sprite footprint that becomes soft at parsec-scale
 * camera distances.
 */
function createGaiaSkyNearStructureLayer(
  layers: GaiaSkyFaithfulBillboardLayer[],
  type: GaiaSkyFaithfulBillboardLayer["type"],
) {
  const selected = layers.filter((layer) => layer.type === type);
  const pointCount = selected.reduce((total, layer) => total + layer.sizes.length, 0);
  const positions = new Float32Array(pointCount * 3);
  const colors = new Float32Array(pointCount * 3);
  let targetOffset = 0;

  for (const layer of selected) {
    for (let index = 0; index < layer.sizes.length; index += 1) {
      const sourceOffset = index * 3;
      const visibility = layer.visibility[index];
      positions[targetOffset] = layer.positions[sourceOffset];
      positions[targetOffset + 1] = layer.positions[sourceOffset + 1];
      positions[targetOffset + 2] = layer.positions[sourceOffset + 2];
      colors[targetOffset] = Math.min(1, layer.colors[sourceOffset] * layer.intensity * visibility);
      colors[targetOffset + 1] = Math.min(
        1,
        layer.colors[sourceOffset + 1] * layer.intensity * visibility,
      );
      colors[targetOffset + 2] = Math.min(
        1,
        layer.colors[sourceOffset + 2] * layer.intensity * visibility,
      );
      targetOffset += 3;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  const points = new Points(
    geometry,
    new PointsMaterial({
      size: type === "star" ? 0.0065 : 0.012,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: type === "star" ? 0.72 : 0.68,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = type === "star" ? 6 : 7;
  return points;
}

function parseGaiaSkyFaithfulBillboards(
  bytes: Uint8Array,
  dustData: Uint8Array,
  definition: GaiaSkyFaithfulBillboardDefinition,
) {
  const layers = new Map<
    number,
    { positions: number[]; colors: number[]; sizes: number[]; visibility: number[] }
  >();
  definition.layers.forEach((layer) => {
    layers.set(layer, { positions: [], colors: [], sizes: [], visibility: [] });
  });
  const random = new JavaRandom(GAIA_BILLBOARD_RANDOM_SEED);
  const lines = new TextDecoder().decode(bytes).split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const values = line.trim().split(/\s+/).map(Number);
    if (values.length < 7 || values.some((value) => !Number.isFinite(value))) continue;
    const layer = definition.layers[random.nextInt(definition.layers.length)];
    const target = layers.get(layer);
    if (!target) throw new Error(`Unsupported Gaia Sky billboard layer ${layer}`);
    const [x, y, z, size, red, green, blue] = values;
    const position = gaiaSkyBillboardToSourcePosition(x, y, z);
    target.positions.push(position[0], position[1], position[2]);
    target.colors.push(red, green, blue);
    target.sizes.push(mapGaiaSkyBillboardSize(size, definition.type));
    target.visibility.push(sampleGaiaSkyFaceOnDustVisibility(x, y, dustData));
  }

  const parsed: GaiaSkyFaithfulBillboardLayer[] = [];
  for (const [layer, values] of layers) {
    if (values.sizes.length === 0) continue;
    parsed.push({
      layer,
      positions: new Float32Array(values.positions),
      colors: new Float32Array(values.colors),
      sizes: new Float32Array(values.sizes),
      visibility: new Float32Array(values.visibility),
      intensity: definition.intensity,
      type: definition.type,
    });
  }
  if (parsed.length === 0) {
    throw new Error(`Gaia Sky billboard dataset is empty: ${definition.url}`);
  }
  return parsed;
}

function sampleGaiaSkyFaceOnDustVisibility(x: number, y: number, dustData: Uint8Array) {
  const [minimumX, , minimumNegativeY] = GAIA_FAITHFUL_VOLUME_BOUNDS.min;
  const [maximumX, , maximumNegativeY] = GAIA_FAITHFUL_VOLUME_BOUNDS.max;
  const xIndex = Math.floor(((x - minimumX) / (maximumX - minimumX)) * GAIA_FAITHFUL_GRID_X);
  const negativeYIndex = Math.floor(
    ((-y - minimumNegativeY) / (maximumNegativeY - minimumNegativeY)) *
      GAIA_FAITHFUL_GRID_NEGATIVE_Y,
  );
  if (
    xIndex < 0 ||
    xIndex >= GAIA_FAITHFUL_GRID_X ||
    negativeYIndex < 0 ||
    negativeYIndex >= GAIA_FAITHFUL_GRID_NEGATIVE_Y
  ) {
    return 1;
  }
  let maximumAlpha = 0;
  for (let zIndex = 0; zIndex < GAIA_FAITHFUL_GRID_Z; zIndex += 1) {
    const alphaOffset =
      ((xIndex * GAIA_FAITHFUL_GRID_Z + zIndex) * GAIA_FAITHFUL_GRID_NEGATIVE_Y + negativeYIndex) *
        4 +
      3;
    maximumAlpha = Math.max(maximumAlpha, dustData[alphaOffset] / 255);
  }
  const dustStrength = Math.min(1, maximumAlpha / GAIA_DUST_MAX_COLUMN_ALPHA);
  return 1 - dustStrength * (1 - GAIA_DUST_VISIBILITY_FLOOR);
}

function mapGaiaSkyBillboardSize(size: number, type: "star" | "hii") {
  const positiveSize = Math.sqrt(Math.max(size, 0.2));
  return type === "star"
    ? Math.min(0.115, Math.max(0.018, positiveSize * 0.018))
    : Math.min(0.45, Math.max(0.08, positiveSize * 0.11));
}

function createGaiaSkyFaithfulBillboardLayer(
  layer: GaiaSkyFaithfulBillboardLayer,
  spriteTexture: Texture,
) {
  return createGalaxyAtlasBillboards(layer, spriteTexture, layer.type === "star" ? 2 : 3);
}

function createGaiaSkyCameraFacingBillboardLayer(
  layer: GaiaSkyFaithfulBillboardLayer,
  spriteTexture: Texture,
) {
  const globalAlpha = 1.5;
  const adjustedColors = new Float32Array(layer.colors.length);
  for (let index = 0; index < layer.sizes.length; index += 1) {
    const offset = index * 3;
    const visibility = layer.visibility[index];
    const rawRed = layer.colors[offset] * layer.intensity * globalAlpha * visibility;
    const rawGreen = layer.colors[offset + 1] * layer.intensity * globalAlpha * visibility;
    const rawBlue = layer.colors[offset + 2] * layer.intensity * globalAlpha * visibility;
    adjustedColors[offset] = rawRed / (rawRed + 1.2);
    adjustedColors[offset + 1] = rawGreen / (rawGreen + 1.2);
    adjustedColors[offset + 2] = rawBlue / (rawBlue + 1.2);
  }

  const { sprites } = createGalaxyParticleLayer(
    { positions: layer.positions, sizes: layer.sizes, colors: adjustedColors },
    {
      texture: spriteTexture,
      opacity: 0.62,
      sizeAttenuation: true,
      alphaTest: 0.006,
      depthTest: true,
      renderOrder: layer.type === "star" ? 3 : 4,
    },
  );
  return sprites;
}

class JavaRandom {
  private static readonly multiplier = 0x5deece66dn;
  private static readonly addend = 0xbn;
  private static readonly mask = (1n << 48n) - 1n;
  private seed: bigint;

  constructor(seed: bigint) {
    this.seed = (seed ^ JavaRandom.multiplier) & JavaRandom.mask;
  }

  nextInt(bound: number) {
    if (!Number.isInteger(bound) || bound <= 0) throw new Error(`Invalid random bound ${bound}`);
    if ((bound & -bound) === bound) {
      return Number((BigInt(bound) * BigInt(this.next(31))) >> 31n);
    }
    let bits: number;
    let value: number;
    do {
      bits = this.next(31);
      value = bits % bound;
    } while (bits - value + (bound - 1) >= 0x8000_0000);
    return value;
  }

  private next(bits: number) {
    this.seed = (this.seed * JavaRandom.multiplier + JavaRandom.addend) & JavaRandom.mask;
    return Number(this.seed >> BigInt(48 - bits));
  }
}

function createVolumeTexture(
  data: Uint8Array,
  width = GAIA_VOLUME_WIDTH,
  height = GAIA_VOLUME_HEIGHT,
  depth = GAIA_VOLUME_DEPTH,
) {
  const expectedByteLength = width * height * depth * 4;
  if (data.byteLength !== expectedByteLength) {
    throw new Error(
      `Unexpected Gaia Sky volume size: ${data.byteLength}; expected ${expectedByteLength}`,
    );
  }
  const texture = new Data3DTexture(data, width, height, depth);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

async function loadGzipVolume(url: string, expectedByteLength = GAIA_VOLUME_BYTE_LENGTH) {
  const compressed = await loadGzipBytes(url);
  if (compressed.byteLength === expectedByteLength) return compressed;
  throw new Error(`Unexpected decompressed Gaia Sky volume size: ${compressed.byteLength}`);
}

async function loadGzipBytes(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load Gaia Sky asset: ${response.status}`);
  const compressed = new Uint8Array(await response.arrayBuffer());
  if (compressed[0] !== 0x1f || compressed[1] !== 0x8b) return compressed;
  const decompressed = await new Response(
    new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  return new Uint8Array(decompressed);
}

function createParticleSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create Gaia Sky particle sprite");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, "rgba(255,255,255,0.68)");
  gradient.addColorStop(0.38, "rgba(255,255,255,0.28)");
  gradient.addColorStop(0.72, "rgba(255,255,255,0.07)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
