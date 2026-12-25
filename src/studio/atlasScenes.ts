import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  TextureLoader,
  Vector3,
} from "three/webgpu";
import { createCrabNebulaVisual } from "../engine/rendering/crabNebulaVisual";
import {
  CRAB_FIELD_PARSECS,
  CRAB_NEBULA,
  getCrabExpansionCentre,
} from "../features/cosmos/crabNebula";
import { getCrabEvolutionFrame } from "../features/cosmos/crabNebulaEvolution";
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

async function crab(scene: Scene, camera: PerspectiveCamera, maps: Maps): Promise<Draw> {
  const gas = createCrabNebulaVisual({ offline: true });
  await gas.ready;
  if (gas.root.userData.loadState !== "ready") throw new Error("Missing Crab data");
  const field = CRAB_FIELD_PARSECS * PARSEC_DISPLAY_UNITS;
  const star = getNeutronStarRecord("J0534+2200")!;
  const radius = NEUTRON_STAR_MODEL.representativeRadiusKm / DISPLAY_UNIT_KM;
  const pulsar = createLensedNeutronStarVisual(radius, star, maps.sky);
  pulsar.setOpacity(1);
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
  scene.add(gas.root, pulsar.photosphere, marker);
  camera.far = field * 8;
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
    for (let i = 0; i < 60; i++)
      colors.setXYZ(
        i,
        tint.r * (1 - i / 59) ** 2,
        tint.g * (1 - i / 59) ** 2,
        tint.b * (1 - i / 59) ** 2,
      );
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
    return { id: star.id, point, exposure, path, trail };
  });
  camera.far = 500000;
  return (ms) => {
    const d = camera.position.length();
    camera.near = Math.min(0.01, d / 5000);
    camera.updateProjectionMatrix();
    const lod = getBlackHoleLod(d, rs, camera.fov, referenceHeight);
    const fade = MathUtils.smoothstep(d, 300, 2000);
    const past = Array.from({ length: fade > 0 ? 60 : 1 }, (_, i) => offsets(ms - i * day * 20));
    const forward = camera.getWorldDirection(new Vector3());
    for (const { id, point, exposure, path, trail } of stars) {
      const offset = past[0].get(id)!;
      point.position.set(offset.xAu, offset.yAu, offset.zAu);
      const depth = forward.dot(point.position.clone().sub(camera.position));
      point.visible = depth > 0;
      point.scale.setScalar(
        Math.max(0, depth) *
          Math.tan((camera.fov * Math.PI) / 360) *
          (0.026 - 0.016 * fade) *
          exposure,
      );
      trail.visible = fade > 0;
      if (trail.visible) {
        trail.material.opacity = 0.82 * fade * exposure;
        past.forEach((frame, i) => {
          const p = frame.get(id)!;
          path.setXYZ(i, p.xAu, p.yAu, p.zAu);
        });
        path.needsUpdate = true;
      }
    }
    hole.mesh.visible = lod.resolvedOpacity > 0;
    hole.setOpacity(lod.resolvedOpacity);
    if (hole.mesh.visible) {
      // The movie changes from orbital years to disc minutes near this epoch.
      hole.setReplayFlow(
        (ms - Date.UTC(2021, 0, 1)) / 1000 / SGR_A_BLACK_HOLE_MODEL.gravitationalTimeSeconds,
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
    const asset = getCataloguedExoplanetAppearance(body).assetId;
    if (!asset) throw new Error("Missing surface for " + body.id);
    cache.get(asset);
    const mesh = new Mesh(
      new SphereGeometry(getExoplanetRadiusDisplayUnits(body) / size, 160, 100),
      new MeshStandardMaterial({ roughness: 0.82, metalness: 0 }),
    );
    scene.add(mesh);
    return { body, mesh, asset };
  });
  scene.add(new AmbientLight(0xcedbff, 0.16), new PointLight(host.color, 4.2, 0, 0));
  camera.far = 150;
  return (ms) => {
    for (const { mesh, body, asset } of bodies) {
      const texture = cache.get(asset);
      if (!texture) throw new Error("Texture unavailable: " + asset);
      applyExoplanetSurfaceMaterials([mesh.material], {
        texture,
        color: body.color,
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
      update = await crab(scene, camera, maps);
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
