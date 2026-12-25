import { dot, exp as gaussian, uniform, materialOpacity, positionView, uv } from "three/tsl";
import {
  BackSide,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three/webgpu";
import {
  accretedCount,
  deepSpread,
  encounterTime,
  encounterShot,
  placeField,
  radialField,
  type RadialField,
  initialEpoch,
  orbitTrack,
  readEncounter,
  STAR_RADIUS,
  type EncounterFrame,
} from "../../features/replay/tidalEncounter";
import { createBlackHoleVisual } from "./blackHoleVisual";
import { BLACK_HOLE_LENS_EXTENT_RS } from "./blackHoleLod";
import type { Animation, Effects } from "./eventReplayVisual";

const { smoothstep: ramp, lerp } = MathUtils;
const { sin, cos, log, exp } = Math;
const DAY = 86400;
const mixDistance = (a: number, b: number, f: number) => exp(lerp(log(a), log(b), f));

// Interpolate orbits across both energy and transverse angular momentum.
// Each seed stays on the same trajectory when scrubbing in either direction.
const columns = 129,
  rows = 5;
function trajectory(beta: number, run: EncounterFrame[]) {
  const centre = orbitTrack(beta);
  const [x, y] = run[0].origin;
  const angle =
    Math.atan2(y, x) - orbitTrack(Math.max(1, beta))(initialEpoch(beta === 5 ? 1 : 0)).phi;
  const spread = beta === 5 ? deepSpread(run[0], run[1]) : undefined;
  const tracks = Array.from({ length: beta < 1 ? 0 : columns * (beta === 5 ? rows : 1) }, (_, i) =>
    orbitTrack(beta, (i % columns) / 64 - 1, spread, (Math.floor(i / columns) - 2) * 0.25),
  );
  return { centre, angle, tracks };
}

export function tidalEncounter({ root, resources, cloud, star, glow, guide }: Effects): Animation {
  const runs = resources.files?.map(readEncounter);
  if (!runs || runs.length !== 2) throw new Error("Missing Price et al. snapshots");
  const fields = runs.map((run) => run.map(radialField));
  const paths = [trajectory(1, runs[0]), trajectory(5, runs[1]), trajectory(0.4, runs[0])];
  const world = {
    radius: 1,
    orientation: new Quaternion(),
    extentRs: BLACK_HOLE_LENS_EXTENT_RS,
    luminousFlow: false,
  };
  const lens = createBlackHoleVisual(resources.sky, world);
  root.add(lens.mesh);
  lens.setOpacity(1);
  const sun = star("#ffcc8a");
  sun.name = "Encounter star";
  const horizon = new Mesh(new SphereGeometry(1, 64, 32), new MeshBasicMaterial({ color: 0 }));
  horizon.name = "Encounter horizon";
  // A back-facing shell outlines the full silhouette from any viewing angle.
  const outline = new Mesh(
    new SphereGeometry(1, 64, 32),
    new MeshBasicMaterial({ color: "#7e92ab", side: BackSide }),
  );
  root.add(horizon, outline);
  const locator = glow(1, "#93c3ff");
  function circle(color: string) {
    const { line, points } = guide(color);
    for (let i = 0; i <= 180; i++) {
      const a = (i * Math.PI) / 90;
      points.setXYZ(i, cos(a), 0, sin(a));
    }
    return line;
  }
  const rim = circle("#c8d8ec");
  const sink = circle("#ff6363");
  const marker = glow(0.56, "#ff4433");
  const halo = glow(1, "#ff9950");
  const core = glow(1, "#ffcf83", true);
  const arc = guide("#f5bd7c");
  const count = runs[0][0].samples.length / 7;
  // Keep the density kernel narrow when the stream is unresolved. Both
  // layers share a single width based on the interpolated half-mass radius.
  function densityField() {
    const layer = cloud(count, 1, 1);
    const material = layer.material;
    const delta = uv().sub(0.5);
    const radius2 = dot(delta, delta);
    material.map = null;
    const width = uniform(1);
    material.sizeNode = width;
    material.scaleNode = positionView.z.negate().div(7).clamp(0, 1);
    material.opacityNode = materialOpacity.mul(gaussian(radius2.mul(-74)).mul(0.0032));
    return { ...layer, width };
  }
  const sheets = [densityField(), densityField()];
  const stream = cloud(count, 0.086, 1);
  const spine = new Float32Array(columns * rows * 2);
  function deposit(
    layer: ReturnType<typeof densityField>,
    field: RadialField,
    other: RadialField,
    fraction: number,
    scale: number,
    weight: number,
  ) {
    layer.sprites.visible = weight > 0;
    layer.material.opacity = weight;
    if (weight <= 0) return;
    const median = lerp(
      field.ordered[Math.floor(field.ordered.length / 2)],
      other.ordered[Math.floor(other.ordered.length / 2)],
      fraction,
    );
    layer.width.value = MathUtils.clamp(0.16 + 0.37 * median * scale, 0.22, 1);
    placeField(field, other, fraction, scale, layer.positions);
    for (let i = 0, j = 0; i < field.samples.length; i += 7, j += 3) {
      const power = field.samples[i + 6] > 0 ? 1 : 0;
      layer.colors[j] = power;
      layer.colors[j + 1] = power * 0.85;
      layer.colors[j + 2] = power * 0.67;
    }
    layer.update();
  }

  return {
    lens,
    frame(t, view, _fit, variant, observer) {
      const wide = variant === 2,
        deep = variant === 1;
      const run = runs[deep ? 1 : 0];
      const { centre, angle, tracks } = paths[variant];
      const time = encounterTime(t);
      const day = (time - initialEpoch(variant)) / DAY;
      const orbit = centre(time);
      const phi = angle + orbit.phi;
      const px = orbit.r * cos(phi),
        pz = -orbit.r * sin(phi);
      const fade = wide ? 0 : ramp(t, 74, 78);
      const tide = wide ? 0.15 * (centre(0).r / orbit.r) ** 3 : ramp(t, 12, 30) * (deep ? 4 : 1.75);
      const split = wide ? 0 : ramp(t, 23, deep ? 30 : 34);
      const shot = encounterShot(t, variant, view);
      const track = view === 3 ? (wide ? 1 : 1 - ramp(t, 40, 65)) : 0;
      const inner = view === 4 && !wide;
      const range = inner ? 36 : mixDistance(shot.range, 3.5 + 5 * tide, track);
      const scale = 7 / range;
      world.radius = 2 * scale;
      lens.mesh.scale.setScalar(world.extentRs * world.radius);
      lens.mesh.visible = (observer || (inner && t >= 78)) && world.radius > 0.0001;
      lens.setSettings({ lensing: observer });
      lens.setReplayFlow(t * 17, wide ? 0 : ramp(t, 78, 91) * 1.1);
      horizon.visible = !lens.mesh.visible;
      horizon.scale.setScalar(world.radius);
      outline.visible = !observer && horizon.visible;
      outline.scale.setScalar(world.radius * 1.038);
      locator.visible = outline.visible;
      locator.scale.setScalar(Math.max(0.68, world.radius * 7));
      locator.material.opacity = 0.44;
      rim.visible = !observer && world.radius < 0.1;
      rim.scale.setScalar(0.105);
      rim.material.opacity = 0.65 * (1 - ramp(world.radius, 0.055, 0.1));
      const removed = accretedCount(time, variant);
      sink.visible = !observer && removed !== undefined && 5 * scale > 0.125;
      sink.scale.setScalar(5 * scale);
      sink.material.opacity = 0.62;
      marker.visible = !observer && !!removed;
      marker.material.opacity = removed ? 0.74 + 0.26 * ramp(Math.log1p(removed), 0, 8) : 0;
      const target = new Vector3(px * track * scale, 0, pz * track * scale);
      const elevation = view === 1 ? 1.565 : view === 2 ? 0.055 : inner ? 0.25 : 1.22;
      const azimuth = view === 2 ? 1.32 : 1.05;
      const eye = new Vector3(
        sin(azimuth) * cos(elevation),
        sin(elevation),
        cos(azimuth) * cos(elevation),
      )
        .multiplyScalar(7)
        .add(target);

      const radius = STAR_RADIUS * scale;
      sun.visible = split < 1;
      sun.position.set(px * scale, 0, pz * scale);
      sun.rotation.y = phi;
      const length = 1 + tide;
      const width = (radius / Math.sqrt(length)) * (1 - split);
      sun.scale.set(radius * length * (1 - split), width, width);
      halo.position.copy(sun.position);
      halo.scale.setScalar(Math.max(0.73, 10 * radius));
      halo.material.opacity = (0.32 + 0.54 * (1 - ramp(radius, 0.05, 0.32))) * (1 - split);
      core.position.copy(halo.position);
      core.scale.setScalar(Math.max(0.245, 3.8 * radius));
      core.material.opacity = (1 - split) * (1 - ramp(radius, 0.01, 0.095));
      arc.line.visible = !observer && (t < 53 || wide);
      arc.line.material.opacity = 0.42 * (1 - track) * (wide ? 1 : 1 - ramp(t, 33, 53));
      if (arc.line.visible) {
        for (let i = 0; i < 181; i++) {
          const f = (i - 90) / 90;
          const o = centre(f ** 3 * Math.max(30000, time * 1.65));
          arc.points.setXYZ(
            i,
            o.r * cos(o.phi + angle) * scale,
            0,
            -o.r * sin(o.phi + angle) * scale,
          );
        }
        arc.points.needsUpdate = true;
      }

      stream.sprites.visible = split > 0 && fade < 1;
      stream.material.opacity = 0;
      if (stream.sprites.visible) {
        const stretch = ramp(t, 25, 42);
        for (let i = 0; i < tracks.length; i++) {
          const offset = (i % columns) / 64 - 1;
          const o = tracks[i](time);
          // Taper the illustrative stretch before it can cross the numerical sink.
          const extension = Math.min(o.r - 5, STAR_RADIUS * tide * (1 - stretch));
          const radial = o.r + offset * extension;
          spine[2 * i] = radial * cos(o.phi + angle);
          spine[2 * i + 1] = -radial * sin(o.phi + angle);
        }
        const seeds = run[0].samples;
        const thickness = (1 + 0.3 * log(1 + Math.abs(time) / 1000)) / Math.sqrt(length);
        for (let i = 0, j = 0; i < seeds.length; i += 7, j += 3) {
          const f = MathUtils.clamp((seeds[i + 2] / STAR_RADIUS + 1) * 64, 0, 127.999);
          const dy = seeds[i],
            dz = seeds[i + 1];
          const g = deep ? MathUtils.clamp(2 + ((2 * dz) / STAR_RADIUS) * stretch, 0, 3.999) : 0;
          const k = 2 * (Math.floor(f) + columns * Math.floor(g));
          const m = deep ? k + 2 * columns : k;
          const a = f % 1,
            b = g % 1;
          const x = lerp(lerp(spine[k], spine[k + 2], a), lerp(spine[m], spine[m + 2], a), b);
          const z = lerp(
            lerp(spine[k + 1], spine[k + 3], a),
            lerp(spine[m + 1], spine[m + 3], a),
            b,
          );
          stream.positions[j] = (x + dz * thickness * sin(phi)) * scale;
          stream.positions[j + 1] = dy * thickness * scale;
          stream.positions[j + 2] = (z + dz * thickness * cos(phi)) * scale;
          stream.colors[j] = 1;
          stream.colors[j + 1] = 0.85;
          stream.colors[j + 2] = 0.67;
        }
        stream.material.opacity =
          (0.004 + 0.009 * stretch + 0.035 * ramp(t, 50, 70)) * split * (1 - fade);
        stream.update();
      }
      const next = run.findIndex((frame) => frame.day >= day);
      const hi = next < 0 ? run.length - 1 : Math.max(2, next);
      const [a, b] = [hi - 1, hi].map((index) => fields[deep ? 1 : 0][index]);
      const fraction = MathUtils.clamp(
        (day - run[hi - 1].day) / (run[hi].day - run[hi - 1].day),
        0,
        1,
      );
      const blend = ramp(fraction, 0, 1);
      deposit(sheets[0], a, b, fraction, scale, fade * (1 - blend));
      deposit(sheets[1], b, a, 1 - fraction, scale, fade * blend);
      return { eye, target, ruler: inner || track > 0 ? undefined : shot.ruler };
    },
  };
}
