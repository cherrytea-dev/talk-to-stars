import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CubeCamera,
  CubeRenderTarget,
  HalfFloatType,
  type WebGPURenderer,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three/webgpu";
import { createCrabNebulaVisual } from "../engine/rendering/crabNebulaVisual";
import {
  CRAB_FIELD_PARSECS,
  CRAB_NEBULA,
  getCrabExpansionCentre,
} from "../features/cosmos/crabNebula";
import { CRAB_END_MS, getCrabEvolutionFrame } from "../features/cosmos/crabNebulaEvolution";
import { getGalacticCentrePosition } from "../features/cosmos/galacticReference";
import { createLensedNeutronStarVisual } from "../engine/rendering/neutronStarVisual";
import {
  getNeutronStarRecord,
  NEUTRON_STAR_MODEL,
} from "../features/neutron-stars/neutronStarCatalog";
import {
  icrsDistanceToDisplayPosition,
  PARSEC_DISPLAY_UNITS,
} from "../features/stellar/coordinates";
import { AU_KM, DISPLAY_UNIT_KM } from "../features/solar/solarUnits";
import { createGaiaSkyQuaternion } from "../features/solar/solarVisualCatalog";
import { getStellarColor, getStellarDisplayExposure } from "../features/stellar/stellarCatalog";
import {
  GALACTIC_CENTRE_SYSTEM_ID,
  materializeGalacticCentreSystem,
} from "../features/galactic-centre/galacticCentreSystems";
import { getBlackHoleReferenceOrientation } from "../engine/rendering/blackHoleReferenceView";
import { createBlackHoleVisual } from "../engine/rendering/blackHoleVisual";
import { getBlackHoleLod, BLACK_HOLE_LENS_EXTENT_RS } from "../engine/rendering/blackHoleLod";
import { SGR_A_BLACK_HOLE_MODEL } from "../engine/rendering/blackHolePhysics";
import { STORM_58 } from "../features/stellar/exomoonCatalog";
import { getCurrentSystemExomoons } from "../features/celestial/currentCelestialSystemSelectors";
import {
  getExoplanetOffset,
  getExoplanetRadiusDisplayUnits,
} from "../features/stellar/stellarSystemCatalog";
import { getCataloguedExoplanetAppearance } from "../features/stellar/exoplanetAppearanceCatalog";
import {
  applyExoplanetSurfaceMaterials,
  ExoplanetSurfaceTextureCache,
} from "../engine/rendering/exoplanetSurfaceAppearance";

type Maps = { sky: Texture; core: Texture; halo: Texture };
type Draw = (ms: number, view: number, seconds: number) => { lens?: boolean; glare?: number };
const day = 86400000;
// Match the 1080p master framing even in small previews and high-resolution stills.
const referenceHeight = 1920;

function lightPoint(map: Texture, color: Color, opacity: number) {
  const sprite = new Sprite(
    new SpriteMaterial({
      map,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  sprite.frustumCulled = false;
  return sprite;
}

async function crab(
  scene: Scene,
  camera: PerspectiveCamera,
  maps: Maps,
  renderer: WebGPURenderer,
  sky: Mesh,
): Promise<Draw> {
  const gas = createCrabNebulaVisual({ offline: true });
  await gas.ready;
  if (gas.root.userData.loadState !== "ready") throw new Error("Missing Crab data");
  const field = CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS;
  const star = getNeutronStarRecord("J0534+2200")!;
  const radius = NEUTRON_STAR_MODEL.representativeRadiusKm / DISPLAY_UNIT_KM;

  // Origin at the pulsar, never at the centre of expansion.
  const centre = icrsDistanceToDisplayPosition(
    CRAB_NEBULA.raDegrees,
    CRAB_NEBULA.decDegrees,
    CRAB_NEBULA.distanceParsecs,
  ).sub(icrsDistanceToDisplayPosition(star.raDegrees!, star.decDegrees!, star.distance.parsecs!));
  const q = gas.root.quaternion;
  gas.root.position.copy(centre);
  gas.root.scale.setScalar(field);
  gas.root.visible = true;
  const explosion = new Vector3()
    .fromArray(getCrabExpansionCentre())
    .multiplyScalar(field)
    .applyQuaternion(q)
    .add(centre);
  const marker = lightPoint(maps.halo, new Color("#b4deff"), 0.85);
  // All pulsar shots share the same gas epoch. Capture only the physical
  // surroundings, before adding the star, beams or marker to the scene.
  camera.far = field * 8;
  sky.scale.setScalar(camera.far * 0.8);
  scene.add(gas.root);
  gas.update(referenceHeight * 1000, -1, CRAB_END_MS, referenceHeight);
  const background = new CubeRenderTarget(1024, { type: HalfFloatType });
  const probe = new CubeCamera(field * 1e-7, camera.far, background);
  // Three sizes attenuated points against the canvas height, even when
  // rendering into a cube face. Match the two for a consistent solid angle.
  const canvas = renderer.getSize(new Vector2());
  try {
    renderer.setSize(background.width, background.height, false);
    probe.update(renderer, scene);
  } finally {
    renderer.setSize(canvas.x, canvas.y, false);
  }
  const pulsar = createLensedNeutronStarVisual(radius, star, background.texture);
  pulsar.setOpacity(1);
  scene.add(pulsar.photosphere, marker);
  return (ms, view, seconds) => {
    const close = view === 1;
    if (close) camera.position.multiplyScalar(radius).applyQuaternion(q);
    else {
      camera.position.multiplyScalar(field).applyQuaternion(q).add(explosion);
    }
    camera.quaternion.premultiply(q);
    const distance = camera.position.length();
    camera.near = distance * 0.0001;
    camera.updateProjectionMatrix();
    const pixels =
      (field * (referenceHeight / 2)) /
      (Math.max(distance, 1) * Math.tan((camera.fov * Math.PI) / 360));
    gas.update(pixels, -1, ms, referenceHeight);
    pulsar.photosphere.visible = close;
    marker.visible = !close;
    marker.material.opacity =
      0.85 * MathUtils.smoothstep(getCrabEvolutionFrame(ms).progress, 0.87, 1);
    marker.scale.setScalar(distance * 0.021);
    if (close)
      pulsar.updateNeutronStar(seconds, ms / 1000, 0, true, camera, { visualSeconds: seconds });
    return { lens: close, glare: getCrabEvolutionFrame(ms).fieldGlare };
  };
}

function galacticCentre(scene: Scene, camera: PerspectiveCamera, maps: Maps): Draw {
  const system = materializeGalacticCentreSystem(GALACTIC_CENTRE_SYSTEM_ID)!;
  const offsets = (ms: number) => system.evaluateOffsets!(system.topology, ms);
  const rs = SGR_A_BLACK_HOLE_MODEL.schwarzschildRadiusKm / AU_KM;
  const orientation = getBlackHoleReferenceOrientation(getGalacticCentrePosition());
  const hole = createBlackHoleVisual(maps.sky, {
    radius: rs,
    orientation,
    extentRs: BLACK_HOLE_LENS_EXTENT_RS,
    gravitationalTimeSeconds: SGR_A_BLACK_HOLE_MODEL.gravitationalTimeSeconds,
  });
  scene.add(hole.mesh);
  const stars = system.stars.map((star) => {
    const tint = getStellarColor(star);
    const exposure = getStellarDisplayExposure(star);
    const point = new Group();
    const core = lightPoint(maps.core, tint, 1);
    const halo = lightPoint(maps.halo, tint, 0.84);
    const light = lightPoint(maps.halo, tint, 0.24);
    core.scale.setScalar(1);
    halo.scale.setScalar(5);
    light.scale.setScalar(13);
    point.add(core, halo, light);
    const geo = new BufferGeometry();
    const path = new BufferAttribute(new Float32Array(3 * 60), 3);
    const colors = new BufferAttribute(new Float32Array(3 * 60), 3);
    geo.setAttribute("position", path);
    geo.setAttribute("color", colors);
    const trail = new Line(
      geo,
      new LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    trail.frustumCulled = false;
    scene.add(point, trail);
    return { id: star.id, point, exposure, path, trail, colors, tint };
  });
  camera.far = 500000;
  return (ms) => {
    const d = camera.position.length();
    camera.near = Math.min(0.01, d / 5000);
    camera.updateProjectionMatrix();
    const lod = getBlackHoleLod(d, rs, camera.fov, referenceHeight);
    const wide = MathUtils.smoothstep(d, 300, 2000);
    const past = Array.from({ length: 60 }, (_, i) => offsets(ms - (i / 59) ** 1.5 * day * 1180));
    const forward = camera.getWorldDirection(new Vector3());
    const delta = new Vector3();
    const lensRadius = BLACK_HOLE_LENS_EXTENT_RS * rs;
    for (const { id, point, exposure, path, trail, colors, tint } of stars) {
      const offset = past[0].get(id)!;
      point.position.set(offset.xAu, offset.yAu, offset.zAu);
      const depth = forward.dot(point.position.clone().sub(camera.position));
      point.visible = depth > 0;
      point.scale.setScalar(
        Math.max(0, depth) *
          Math.tan((camera.fov * Math.PI) / 360) *
          (0.026 - 0.012 * wide) *
          exposure,
      );
      trail.material.opacity = 0.94 * exposure;
      past.forEach((frame, i) => {
        const p = frame.get(id)!;
        path.setXYZ(i, p.xAu, p.yAu, p.zAu);
        // Guides are unlensed. Feather only the part where the image of
        // the star departs from its geometric position inside the lens.
        delta.set(p.xAu, p.yAu, p.zAu).sub(camera.position);
        const z = delta.dot(forward);
        const impact = z > 0 ? (delta.addScaledVector(forward, -z).length() * d) / z : Infinity;
        const alpha =
          (1 - i / 59) ** 2 * MathUtils.smoothstep(impact, lensRadius * 0.75, lensRadius);
        colors.setXYZ(i, tint.r * alpha, tint.g * alpha, tint.b * alpha);
      });
      path.needsUpdate = colors.needsUpdate = true;
    }
    hole.mesh.visible = lod.resolvedOpacity > 0;
    hole.setOpacity(lod.resolvedOpacity);
    if (hole.mesh.visible) {
      // Compress orbital years into disc minutes to avoid temporal aliasing.
      hole.setReplayFlow(
        (ms - Date.UTC(2009, 0, 1)) /
          1000 /
          30000 /
          SGR_A_BLACK_HOLE_MODEL.gravitationalTimeSeconds,
        1,
      );
      hole.update(camera, 0, 0, camera.position);
    }
    return { lens: hole.mesh.visible };
  };
}

function planetary(scene: Scene, camera: PerspectiveCamera, loader: TextureLoader): Draw {
  const host = STORM_58;
  const size = getExoplanetRadiusDisplayUnits(host);
  const cache = new ExoplanetSurfaceTextureCache(() => {}, loader);
  const bodies = [host, ...getCurrentSystemExomoons(host.id)].map((body) => {
    const { assetId: asset, scarletKelvin } = getCataloguedExoplanetAppearance(body);
    if (!asset) throw new Error("Missing surface for " + body.id);
    cache.get(asset);
    const Surface = scarletKelvin ? MeshStandardNodeMaterial : MeshStandardMaterial;
    const mesh = new Mesh(
      new SphereGeometry(getExoplanetRadiusDisplayUnits(body) / size, 160, 100),
      new Surface({ roughness: 0.82, metalness: 0 }),
    );
    scene.add(mesh);
    return { body, mesh, asset, scarletKelvin };
  });
  scene.add(new AmbientLight(0xcedbff, 0.16), new PointLight(host.color, 4.2, 0, 0));
  camera.far = 150;
  return (ms, _view, seconds) => {
    for (const { mesh, body, asset, scarletKelvin } of bodies) {
      const texture = cache.get(asset);
      if (!texture) throw new Error("Texture unavailable: " + asset);
      applyExoplanetSurfaceMaterials([mesh.material], {
        texture,
        color: body.color,
        scarletKelvin,
        seconds,
        shadowsVisible: body !== host,
      });
      if ("semimajorAxisAu" in body)
        mesh.position.copy(getExoplanetOffset(body, ms)).divideScalar(size);
    }
    return {};
  };
}

export async function prepareAtlasScene(
  id: string,
  scene: Scene,
  camera: PerspectiveCamera,
  maps: Maps,
  loader: TextureLoader,
  renderer: WebGPURenderer,
  ready: Promise<void>,
): Promise<Draw> {
  const sky = new Mesh(
    new SphereGeometry(1, 96, 64),
    new MeshBasicMaterial({
      side: BackSide,
      map: maps.sky,
      color: "#394453",
      toneMapped: false,
      depthWrite: false,
    }),
  );
  sky.quaternion.copy(createGaiaSkyQuaternion());
  sky.renderOrder = -20;
  scene.add(sky);
  let update: Draw;
  switch (id) {
    case CRAB_NEBULA.id:
      await ready;
      update = await crab(scene, camera, maps, renderer, sky);
      break;
    case "sagittarius-a-star":
      update = galacticCentre(scene, camera, maps);
      break;
    case STORM_58.id:
      update = planetary(scene, camera, loader);
      break;
    default:
      throw new Error("Unsupported Atlas scene: " + id);
  }
  return (time, view, seconds) => {
    const frame = update(time, view, seconds);
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far * 0.8);
    return frame;
  };
}
