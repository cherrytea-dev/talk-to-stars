import type { ReplayMeter } from "../../features/replay/scenarioPlayback";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  Quaternion,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type PerspectiveCamera,
  type Texture,
} from "three/webgpu";
import {
  mix,
  positionWorld,
  texture,
  uniform,
  vec3,
  normalView,
  positionViewDirection,
} from "three/tsl";
import { NEUTRON_STAR_SURFACE_TINT } from "../../features/neutron-stars/neutronStarSurface";
import { findEventReplay, type EventReplayId } from "../../features/replay/eventReplay";
import { SOLAR_VISUALS } from "../../features/solar/solarVisualCatalog";
import { createGalaxyParticleLayer } from "./galaxyParticleLayer";
import { createFlashTexture } from "./crabNebulaVisual";
import { createBlackHoleVisual } from "./blackHoleVisual";
import { BLACK_HOLE_LENS_EXTENT_RS } from "./blackHoleLod";
import { createStellarFlameCorona } from "./stellarLabCorona";
import { tintedPhotosphereStudy } from "./stellarSurfaceStudy";
import { eclipseFrame, echoDelay, inspiralFrame } from "../../features/replay/eventGeometry";

import { tidalEncounter } from "./tidalEncounterVisual";

export function loadEventFiles(id: EventReplayId, signal?: AbortSignal) {
  return Promise.all(
    (findEventReplay(id)?.setting?.files ?? []).map(async (url) => {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error("Missing replay data " + url);
      return response.arrayBuffer();
    }),
  );
}

const { smoothstep: ease, lerp } = MathUtils;
const { sin, cos, exp, PI } = Math;
const tau = 2 * PI;
type Resources = {
  files?: ArrayBuffer[];
  halo: Texture;
  core: Texture;
  sky: Texture;
  load: (url: string) => Texture;
};
type Shot = {
  eye: Vector3;
  target?: Vector3;
  view?: number;
  ruler?: { label: string; worldLength: number; readout?: string; meter?: ReplayMeter };
};
export type Animation = {
  frame: (seconds: number, view: number, fit: number, variant: number, observer: boolean) => Shot;
  lens?: ReturnType<typeof createBlackHoleVisual>;
  ready?: () => boolean;
};

function effects(resources: Resources) {
  const root = new Group();
  const flash = createFlashTexture();
  const seconds = uniform(0);
  let seed = 127;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function cloud(count: number, size: number, brightness: number, soft = true) {
    const positions = new Float32Array(count * 3),
      colors = new Float32Array(count * 3);
    const layer = createGalaxyParticleLayer(
      {
        positions,
        colors,
        sizes: Float32Array.from({ length: count }, () => size * (0.35 + rand())),
      },
      {
        texture: soft ? resources.halo : resources.core,
        opacity: brightness,
        sizeAttenuation: true,
        renderOrder: 2,
      },
    );
    layer.positions.setUsage(DynamicDrawUsage);
    layer.colors.setUsage(DynamicDrawUsage);
    root.add(layer.sprites);
    return {
      positions,
      colors,
      material: layer.material,
      sprites: layer.sprites,
      count,
      update() {
        layer.positions.needsUpdate = layer.colors.needsUpdate = true;
      },
    };
  }
  function glow(size: number, color: string, sharp = false) {
    const s = new Sprite(
      new SpriteMaterial({
        map: sharp ? flash : resources.halo,
        color,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    s.scale.setScalar(size);
    s.renderOrder = 4;
    root.add(s);
    return s;
  }
  function star(tint?: string) {
    const m = new MeshBasicNodeMaterial({ toneMapped: false });
    m.colorNode = tintedPhotosphereStudy(tint);
    const star = new Mesh(new SphereGeometry(1, 72, 48), m);
    star.add(createStellarFlameCorona(tint ? new Color(tint) : undefined, undefined, seconds).mesh);
    root.add(star);
    return star;
  }
  function guide(color: string, count = 181) {
    const geometry = new BufferGeometry();
    const points = new Float32BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute("position", points);
    const line = new Line(
      geometry,
      new LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    line.frustumCulled = false;
    root.add(line);
    return { line, points };
  }
  // Faint reference points keep orbital motion legible without an inferred sky position.
  const field = cloud(3600, 0.48, 0.42, false);
  for (let i = 0; i < field.count; i++) {
    const z = 2 * rand() - 1,
      a = tau * rand(),
      r = Math.sqrt(1 - z * z);
    field.positions.set([100 * r * cos(a), 100 * r * sin(a), 100 * z], i * 3);
    const v = 0.12 + rand() ** 5;
    field.colors.set([v * 0.72, v * 0.83, v], i * 3);
  }
  return { root, rand, cloud, glow, star, guide, resources, flash, seconds, field };
}
export type Effects = ReturnType<typeof effects>;

function disruption({ root, star, cloud, rand, glow, resources }: Effects): Animation {
  const lens = createBlackHoleVisual(resources.sky, {
    radius: 0.27,
    orientation: new Quaternion(),
    extentRs: BLACK_HOLE_LENS_EXTENT_RS,
    luminousFlow: false,
  });
  root.add(lens.mesh);
  lens.setOpacity(1);
  const sun = star("#ffbc74"),
    glare = glow(3.8, "#ffa65d");
  const gas = cloud(18000, 0.105, 0.12);
  gas.sprites.renderOrder = 10;
  const seeds = Float32Array.from({ length: gas.count * 4 }, rand);
  return {
    lens,
    frame(t, view, _fit, wide) {
      const stretch = ease(t, 3, 10),
        split = ease(t, 8, 11),
        disc = ease(t, 12, 21);
      const angle = wide ? lerp(-1.27, 1.27, ease(t, 0, 21)) : lerp(-1.27, 0.18, ease(t, 0, 11));
      const radius = wide
        ? lerp(3.16, 4.65, ease(Math.abs(t - 10), 0, 10))
        : lerp(4.65, 1.58, ease(t, 0, 10));
      sun.position.set(radius * sin(angle), 0.32 * (1 - stretch), radius * cos(angle));
      sun.rotation.y = angle;
      gas.sprites.visible = !wide;
      if (wide) {
        const tide = 0.32 * (1 - ease(Math.abs(t - 10), 0, 8));
        sun.scale.set(0.51 * (1 + tide), 0.51 / (1 + tide), 0.51);
        sun.visible = true;
        glare.position.copy(sun.position);
        glare.material.opacity = 0.85;
        lens.setReplayFlow(t * 46, 0.045);
        return {
          eye: view === 1 ? new Vector3(0, 9, 0.5) : new Vector3(0, view === 2 ? 0.7 : 5, 8),
        };
      }
      const width = 0.51 * (1 - 0.82 * stretch) * (1 - split);
      sun.scale.set(0.51 * (1 + 3.1 * stretch) * (1 - split), width, width);
      sun.visible = width > 0.001;
      glare.position.copy(sun.position);
      glare.material.opacity = 0.85 * (1 - split);
      gas.material.opacity = 0.085 * ease(t, 6, 10) * (1 - 0.72 * disc);
      for (let i = 0; i < gas.count; i++) {
        const a = seeds[4 * i] * 2 - 1,
          b = seeds[4 * i + 1] - 0.5,
          c = seeds[4 * i + 2] - 0.5,
          d = seeds[4 * i + 3];
        const escape = a < -0.38;
        const flight = Math.max(t - 9, 0);
        const phi =
          angle +
          a * stretch * 1.16 +
          flight * (escape ? 0.12 : 0.43 + 0.4 * a) +
          0.024 * sin(d * 30);
        const r =
          radius +
          b * (0.22 + disc * 0.63) +
          (escape
            ? flight * (-a - 0.38) * 1.14
            : sin(flight * 0.66) * (0.65 - 0.6 * a) + disc * 0.52);
        const spread = 0.18 + (escape ? flight * 0.032 : 0.12 * disc);
        gas.positions.set(
          [r * sin(phi), c * spread + 0.07 * sin(3 * phi) + 0.32 * (1 - stretch), r * cos(phi)],
          i * 3,
        );
        gas.colors.set([1, 0.3 + 0.47 * d, 0.06 + 0.33 * d * d], i * 3);
      }
      gas.update();
      lens.setReplayFlow(t * 46, 0.045 + disc * 1.6);
      const zoom = ease(t, 0, 11),
        elevation = view === 1 ? 1.5 : view === 2 ? 0.07 : 0.44 + 0.26 * sin(t * 0.24);
      const distance = lerp(8, 6.6, zoom);
      const target = new Vector3(-2 * (1 - zoom), 0, 0);
      return {
        target,
        eye: target
          .clone()
          .add(new Vector3(0, sin(elevation), cos(elevation)).multiplyScalar(distance)),
      };
    },
  };
}

function echo({ glow, cloud, rand, guide }: Effects): Animation {
  const core = glow(2.4, "#ffe6b4", true),
    halo = glow(6, "#92cdff");
  const dust = cloud(78000, 0.18, 0.43);
  const delay = new Float32Array(dust.count),
    weight = new Float32Array(dust.count);
  // Corrugated, overlapping sheets. Only illumination changes, never the positions.
  for (let i = 0; i < dust.count; i++) {
    const a = rand() * tau,
      r = 3.6 * Math.sqrt(rand()),
      x = r * cos(a),
      y = r * sin(a);
    const z =
      ((i % 5) - 2) * 0.59 +
      0.47 * sin(x * 2 + y + (i % 5) * 1.4) +
      0.32 * cos(y * 3 - x + (i % 5)) +
      0.105 * sin(8 * a + 4 * r) +
      0.073 * cos(10 * x - 3 * y) +
      0.037 * sin(17 * y + 8 * x) +
      (rand() - 0.5) * 0.115;
    dust.positions.set([x, y, z], i * 3);
    delay[i] = echoDelay(x, y, z);
    weight[i] =
      (0.4 + 0.6 * rand()) *
      (0.53 + 0.47 * sin(11 * r + 3 * sin(a * 5) + z * 3) ** 2) *
      (1 - ease(r, 2.7, 3.65));
  }
  const curves = Array.from({ length: 6 }, () => guide("#7cd6ff"));
  return {
    frame(t, view) {
      const peak = exp(-(((t - 0.7) / 0.63) ** 2)),
        path = 0.015 + Math.max(0, t - 0.65) * 0.171;
      core.scale.setScalar(2.2 + peak * 10);
      halo.material.opacity = 0.07 + 0.85 * peak;
      const turn = view === 1 ? 0 : view === 2 ? 1 : ease(t, 10, 15) * (1 - ease(t, 18, 23));
      for (let i = 0; i < dust.count; i++) {
        const delta = path - delay[i];
        const power =
          weight[i] *
          (exp(-((delta / 0.16) ** 2)) +
            0.28 * exp(-(((delta - 0.22) / 0.32) ** 2)) +
            0.038 * turn);
        const warm = ease(delta, -0.07, 0.23);
        dust.colors[3 * i] = power * (0.2 + 1.25 * warm);
        dust.colors[3 * i + 1] = power * (0.64 - 0.24 * warm);
        dust.colors[3 * i + 2] = power * (1.55 - 1.42 * warm);
      }
      dust.update();
      curves.forEach(({ points, line }, i) => {
        line.visible = turn > 0.1;
        line.material.opacity = 0.38 * turn;
        const a = (PI * i) / curves.length;
        for (let j = 0; j < points.count; j++) {
          const r = (j / 90 - 1) * Math.sqrt(path * (path + 5));
          points.setXYZ(j, r * cos(a), r * sin(a), (r * r - path * path) / (2 * path));
        }
        points.needsUpdate = true;
      });
      const angle = 1.42 * turn;
      return {
        eye: new Vector3(sin(angle), 0, cos(angle)).multiplyScalar(5.2 + 2.35 * ease(t, 0, 11)),
      };
    },
  };
}

function merger({ root, cloud, glow, rand, guide }: Effects): Animation {
  const stars = [0, 1].map(() => {
    const material = new MeshBasicNodeMaterial();
    const mu = normalView.dot(positionViewDirection).abs();
    material.colorNode = mix(
      vec3(0.16, 0.39, 0.86),
      uniform(new Color(NEUTRON_STAR_SURFACE_TINT)),
      mu.sqrt(),
    );
    const body = new Mesh(new SphereGeometry(0.43, 64, 40), material);
    root.add(body);
    return { body, halo: glow(3.2, "#82bbff"), wave: guide("#65ceff") };
  });
  const flash = glow(12, "#f8fdff", true),
    fire = glow(4, "#76beff");
  const debris = cloud(36000, 0.15, 0.19);
  const seeds = Float32Array.from({ length: debris.count * 4 }, rand);
  return {
    frame(t, view) {
      const { radius, phase } = inspiralFrame(t);
      const age = Math.max(0, t - 10),
        merge = ease(t, 10, 10.7),
        cool = ease(t, 15, 21);
      stars.forEach(({ body, halo, wave }, i) => {
        const a = phase + i * PI;
        body.position.set(cos(a), 0, sin(a)).multiplyScalar(radius * (1 - merge));
        body.scale.setScalar(1 - merge);
        body.visible = halo.visible = merge < 1;
        halo.position.copy(body.position);
        halo.material.opacity = 0.95 * (1 - merge);
        wave.line.material.opacity = 0.68 * (1 - ease(t, 10, 12));
        for (let j = 0; j < wave.points.count; j++) {
          const lag = j / 36,
            r = radius + lag * 1.16 + age * 2;
          const theta =
            inspiralFrame(Math.max(0, Math.min(t, 10) - lag)).phase + i * PI - lag * 0.55;
          wave.points.setXYZ(j, r * cos(theta), 0, r * sin(theta));
        }
        wave.points.needsUpdate = true;
      });
      const flare = exp(-(((t - 10.67) / 0.47) ** 2));
      flash.material.opacity = flare;
      flash.scale.setScalar(6 + 10 * flare);
      fire.scale.setScalar(2.3 + age * 0.47);
      fire.material.color.setRGB(lerp(0.24, 1, cool), lerp(0.59, 0.16, cool), lerp(1, 0.035, cool));
      fire.material.opacity = merge * (1 - 0.37 * cool);
      debris.sprites.visible = merge > 0;
      debris.material.opacity = merge * (0.21 - 0.035 * cool);
      if (merge > 0)
        for (let i = 0; i < debris.count; i++) {
          const a = seeds[4 * i],
            b = seeds[4 * i + 1],
            c = seeds[4 * i + 2],
            d = seeds[4 * i + 3];
          const wind = i % 3 === 0;
          const theta =
            phase +
            (i % 2) * PI +
            4 * a +
            (0.56 * age) / (1 + a * 3) +
            0.085 * sin(23 * a) +
            0.52 * (d - 0.5) +
            (wind ? tau * d : 0);
          const h = (b * 2 - 1) * (wind ? 1 : 0.13 + 0.12 * sin(5 * a) ** 2);
          const r = (0.32 + Math.sqrt(age) * (wind ? 1.06 : 0.84)) * (0.14 + 0.68 * a + 0.23 * c);
          const rho = r * Math.sqrt(1 - h * h);
          debris.positions.set([rho * cos(theta), r * h, rho * sin(theta)], 3 * i);
          const red = Math.min(1, cool + (wind ? 0 : 0.26));
          const brightness = (0.18 + 0.82 * d) * (wind ? 0.63 : 1);
          debris.colors.set(
            [
              brightness * (0.27 + red),
              brightness * (0.68 - 0.53 * red),
              brightness * (1.55 - 1.51 * red),
            ],
            3 * i,
          );
        }
      debris.update();
      const tilt = view === 1 ? 1.54 : view === 2 ? 0.13 : 1.04 - 0.62 * ease(t, 10, 19);
      const distance = 6.9 - 3.25 * ease(t, 0, 10) + 4.8 * ease(t, 10, 22);
      return { eye: new Vector3(0, sin(tilt), cos(tilt)).multiplyScalar(distance) };
    },
  };
}

function eclipse({ root, star, glow, resources, cloud, rand, field, guide }: Effects): Animation {
  const earthMap = resources.load(SOLAR_VISUALS.earth.surface!.textureUrl);
  const clouds = resources.load(SOLAR_VISUALS.earth.cloudLayer!.textureUrl);
  const moonMap = resources.load(SOLAR_VISUALS.moon.surface!.textureUrl);
  const earthMaterial = new MeshBasicNodeMaterial();
  const axis = uniform(new Vector3());
  const distance = positionWorld.xy.sub(axis.xy).length();
  const penumbra = distance.div(0.53).clamp().pow(1.6);
  const shadow = distance.sub(0.015).div(0.13).clamp().mul(0.085).add(penumbra.mul(0.915));
  const limb = normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
  const blue = texture(earthMap).rgb.mul(1.38);
  const surface = mix(blue, vec3(1), texture(clouds).r.mul(0.82));
  earthMaterial.colorNode = surface
    .mul(shadow)
    .mul(positionWorld.z.mul(0.82).add(0.21).clamp(0.035, 1))
    .add(vec3(0.045, 0.31, 0.8).mul(limb));
  const earth = new Mesh(new SphereGeometry(1, 128, 80), earthMaterial);
  const moon = new Mesh(new SphereGeometry(1, 96, 64), new MeshBasicMaterial({ map: moonMap }));
  root.add(earth, moon);
  const sun = star(),
    glare = glow(7, "#ffbe77");
  const cone = [guide("#98c9ff"), guide("#98c9ff")];
  const rays = cloud(44000, 0.068, 0.16);
  for (let i = 0; i < rays.count; i++) {
    const a = rand() * tau,
      length = rand() ** 2;
    const r = 1.04 + length * (0.75 + 1.07 * cos(3 * a) ** 4 + 0.26 * sin(15 * a) ** 2);
    const phi = a + 0.14 * length * sin(5 * a);
    rays.positions.set([r * cos(phi), r * sin(phi), 0], 3 * i);
    const v = (1 - length) ** 3 * (0.35 + 0.65 * sin(49 * a) ** 2);
    rays.colors.set([v * 0.65, v * 0.83, v], 3 * i);
  }
  return {
    ready: () => [earthMap, clouds, moonMap].every((map) => map.image),
    frame(t, view, fit) {
      const { x, y, hourAngle, declination, separation } = eclipseFrame(t);
      const shot = view || (t < 4 ? 1 : t < 10 || t >= 19 ? 2 : 3);
      const local = shot === 3;
      field.sprites.visible = !local;
      earth.visible = !local;
      earth.rotation.set(declination, hourAngle - PI / 2, 0, "XYZ");
      axis.value.set(x, y, 0);
      moon.visible = shot !== 2;
      sun.visible = glare.visible = shot !== 2;
      // Keep the foreground Moon entirely in front of the photosphere and
      // preserve its apparent diameter as the camera adapts to field of view.
      const skyDistance = 4.35;
      moon.position.set(
        local ? separation / 2 : (x * 2) / 3,
        local ? 0 : (y * 2) / 3,
        local ? (skyDistance * fit) / 2 : 4,
      );
      moon.scale.setScalar(local ? 1.0566 / 2 : 0.272);
      cone.forEach(({ line, points }, i) => {
        line.visible = shot === 1;
        const sign = i === 0 ? 1 : -1;
        points.setXYZ(0, moon.position.x, moon.position.y + sign * 0.272, 4);
        points.setXYZ(1, x, y + sign * 0.015, 0);
        line.geometry.setDrawRange(0, 2);
        points.needsUpdate = true;
      });
      moon.material.color.setScalar(local ? 0.002 : 0.36);
      sun.position.set(0, 0, local ? 0 : 12);
      sun.scale.setScalar(local ? 1 : 2.55);
      glare.position.copy(sun.position);
      glare.scale.setScalar(local ? 7 : 16);
      const total = 1 - ease(Math.abs(separation), 0.04, 0.4);
      glare.material.opacity = local ? 0.76 * (1 - total) : 1;
      rays.sprites.visible = local;
      rays.material.opacity = 0.03 + 0.61 * total;
      sun.children[0].visible = !local || total < 0.98;
      if (local) return { eye: new Vector3(0, 0, skyDistance), view: shot };
      if (shot === 1)
        return { eye: new Vector3(12, 3, 7), view: shot, target: new Vector3(0, 0, 6.6) };
      return { eye: new Vector3(0.06, 0.12, 2.52), view: shot };
    },
  };
}

const builders: Record<EventReplayId, (e: Effects) => Animation> = {
  "tidal-encounter": tidalEncounter,
  at2019qiz: disruption,
  "v838-mon": echo,
  gw170817: merger,
  "eclipse-2024": eclipse,
};

export function eventCameraFit(camera: PerspectiveCamera) {
  return Math.max(0.8, 0.64 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect));
}

export function applyEventCamera(
  camera: PerspectiveCamera,
  shot: Shot,
  fit: number,
  focus: Vector3,
) {
  focus.set(0, 0, 0);
  if (shot.target) focus.copy(shot.target);
  camera.position.copy(shot.eye).sub(focus).multiplyScalar(fit).add(focus);
  camera.lookAt(focus);
}

/** Local event layer in the Atlas scene. The camera, tick and renderer belong to FlightLab. */
export function createEventReplayVisual(id: EventReplayId, resources: Resources) {
  const e = effects(resources),
    actor = builders[id](e);
  let previous:
    | { seconds: number; view: number; fit: number; variant: number; observer: boolean; shot: Shot }
    | undefined;
  return {
    root: e.root,
    ready: () => actor.ready?.() ?? true,
    currentView: () => previous?.shot.view,
    ruler(camera: PerspectiveCamera, height: number) {
      const shot = previous?.shot;
      if (!shot?.ruler || !shot.target) return;
      const distance = camera.position.distanceTo(shot.target);
      if (distance <= 0) return;
      const pixels =
        (height * camera.projectionMatrix.elements[5] * shot.ruler.worldLength) / (2 * distance);
      return {
        label: shot.ruler.label,
        pixels,
        readout: shot.ruler.readout,
        meter: shot.ruler.meter,
      };
    },
    frame(seconds: number, view: number, fit: number, variant = 0, observer = false) {
      if (
        previous &&
        seconds === previous.seconds &&
        view === previous.view &&
        fit === previous.fit &&
        variant === previous.variant &&
        observer === previous.observer
      )
        return previous.shot;
      e.seconds.value = seconds;
      const shot = actor.frame(seconds, view, fit, variant, observer);
      previous = { seconds, view, fit, variant, observer, shot };
      return shot;
    },
    lens: actor.lens,
    updateLens(camera: PerspectiveCamera) {
      actor.lens?.update(camera, 0, 0, camera.position);
    },
    dispose() {
      e.root.removeFromParent();
      actor.lens?.mesh.removeFromParent();
      actor.lens?.dispose();
      e.root.traverse((node) => {
        if (node instanceof Mesh || node instanceof Line || node instanceof Sprite) {
          if (!(node instanceof Sprite)) node.geometry.dispose();
          node.material.dispose();
        }
      });
      e.flash.dispose();
    },
  };
}
