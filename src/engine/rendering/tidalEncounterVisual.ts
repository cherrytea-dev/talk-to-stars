import { dot, exp as gaussian, materialOpacity, positionView, uv } from "three/tsl";
import { MathUtils, Quaternion, Vector3 } from "three/webgpu";
import {
  encounterTime,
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

// Orient the orbit from the published initial stellar centre. The wide control
// uses the same periapsis direction as the shallow pass.
function trajectory(beta: number, initial: EncounterFrame) {
  const centre = orbitTrack(beta);
  const [x, y] = initial.origin;
  const angle = Math.atan2(y, x) - orbitTrack(Math.max(1, beta))(-7 * 3600).phi;
  const tracks =
    beta < 1 ? [] : Array.from({ length: 129 }, (_, i) => orbitTrack(beta, i / 64 - 1));
  return { centre, angle, tracks };
}

export function tidalEncounter({ root, resources, cloud, star, glow, guide }: Effects): Animation {
  const runs = resources.files?.map(readEncounter);
  if (!runs || runs.length !== 2) throw new Error("Missing Price et al. snapshots");
  const paths = [trajectory(1, runs[0][0]), trajectory(5, runs[1][0]), trajectory(0.4, runs[0][0])];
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
  const halo = glow(1, "#ff9950");
  const core = glow(1, "#ff813b", true);
  const arc = guide("#f5bd7c");
  const count = runs[0][0].samples.length / 7;
  // A soft density kernel with a narrow core preserves the stream. Cap its
  // angular extent at the focal plane so foreground parcels cannot cover it.
  function densityField() {
    const layer = cloud(count, 1.05, 1);
    const material = layer.material;
    const delta = uv().sub(0.5);
    const radius2 = dot(delta, delta);
    material.map = null;
    material.scaleNode = positionView.z.negate().div(7).clamp(0, 1);
    material.opacityNode = materialOpacity.mul(
      gaussian(radius2.mul(-34))
        .mul(0.014)
        .add(gaussian(radius2.mul(-880)).mul(0.44)),
    );
    return layer;
  }
  const sheets = [densityField(), densityField()];
  const stream = cloud(count, 0.105, 1);
  const spine = new Float32Array(129 * 2);
  // Cross-fade neighbouring fields, never morph unrelated particles. Limit
  // advection to a fraction of the local crossing time near the centre.
  function deposit(
    layer: typeof stream,
    frame: EncounterFrame,
    day: number,
    scale: number,
    weight: number,
  ) {
    layer.sprites.visible = weight > 0;
    layer.material.opacity = weight;
    if (weight <= 0) return;
    const s = frame.samples;
    const dt = ((day - frame.day) * DAY) / 4.92553565;
    for (let i = 0, j = 0; i < s.length; i += 7, j += 3) {
      const x = s[i],
        y = s[i + 1],
        z = s[i + 2];
      const u = s[i + 6];
      const v2 = s[i + 3] ** 2 + s[i + 4] ** 2 + s[i + 5] ** 2;
      const r2 = x * x + y * y + z * z;
      const step = dt / Math.sqrt(1 + (dt * dt * v2) / (0.0625 * r2 + 1));
      layer.positions[j] = (x + step * s[i + 3]) * scale;
      layer.positions[j + 1] = (z + step * s[i + 5]) * scale;
      layer.positions[j + 2] = -(y + step * s[i + 4]) * scale;
      const heat = ramp(u, 0.32, 0.82);
      const power = u > 0 ? 0.048 + 0.42 * heat * heat : 0;
      layer.colors[j] = power * (1 - 0.68 * heat);
      layer.colors[j + 1] = power * (0.23 + 0.43 * heat);
      layer.colors[j + 2] = power * (0.065 + heat * heat * 1.45);
    }
    layer.update();
  }

  return {
    lens,
    frame(t, view, _fit, variant) {
      const wide = variant === 2,
        deep = variant === 1;
      const run = runs[deep ? 1 : 0];
      const { centre, angle, tracks } = paths[variant];
      const time = encounterTime(t);
      const day = time / DAY;
      const orbit = centre(time);
      const phi = angle + orbit.phi;
      const px = orbit.r * cos(phi),
        pz = -orbit.r * sin(phi);
      const fade = wide ? 0 : ramp(t, 74, 78);
      const tide = wide ? 0.15 * (centre(0).r / orbit.r) ** 3 : ramp(t, 12, 30) * (deep ? 4 : 1.75);
      const split = wide ? 0 : ramp(t, deep ? 26 : 29, deep ? 31 : 36);

      // One uniform change of units per shot keeps the full orbit and the
      // sub-AU close-up inside the same local camera's depth range.
      const overview = orbit.r * (wide ? 1.42 : deep ? 2.45 : 1.67);
      const lateRange = mixDistance(19000, 140000, ramp(t, 78, 120)) * (deep ? 1.45 : 1);
      const wideShot = mixDistance(overview, lateRange, fade);
      const close = wide
        ? 3.5
        : deep
          ? mixDistance(3.2, overview, ramp(t, 21, 28))
          : 3.2 + 2 * ramp(t, 20, 30) + 0.0015 * Math.max(0, time);
      const follow =
        view === 3
          ? 1
          : view === 0
            ? 1 - ramp(t, 2, 12) + ramp(t, 16, 24) * (1 - ramp(t, deep ? 26 : 56, deep ? 32 : 71))
            : 0;
      const track = follow * (wide ? 1 : 1 - ramp(t, 56, 71));
      const tourInner = view === 0 ? ramp(t, 94, 105) * (1 - ramp(t, 108, 120)) : 0;
      const inner = wide ? 0 : view === 4 ? 1 : tourInner;
      const range = mixDistance(mixDistance(wideShot, close, track), 36, inner);
      const scale = 7 / range;
      world.radius = 2 * scale;
      lens.mesh.scale.setScalar(world.extentRs * world.radius);
      lens.mesh.visible = world.radius > 0.0001;
      lens.setReplayFlow(t * 17, wide ? 0 : ramp(t, 74, 91) * 1.1);
      const centreWeight = wide ? 0.45 : lerp(0.42, 0, ramp(t, 63, 88));
      // During logarithmic zoom, constrain the offset in screen space as
      // well as in world space so the shrinking star cannot leave the frame.
      const focus =
        (1 - inner) *
        (track > 0
          ? Math.max(lerp(centreWeight, 1, track), 1 - (0.36 * range) / orbit.r)
          : centreWeight);
      const target = new Vector3(px * focus * scale, 0, pz * focus * scale);
      const elevation =
        view === 1
          ? 1.565
          : view === 2
            ? 0.055
            : view === 4
              ? 0.25
              : 0.35 + 0.84 * ramp(t, 30, 58) - 0.8 * ramp(t, 79, 111);
      const azimuth =
        view === 0
          ? lerp(-0.45 + 0.014 * t, angle - 2 * Math.PI, ramp(t, 10, 24) * (1 - ramp(t, 35, 60)))
          : view === 2
            ? 1.32
            : 0.12;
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
      halo.scale.setScalar(Math.max(0.43, 10 * radius));
      halo.material.opacity = (0.32 + 0.54 * (1 - ramp(radius, 0.05, 0.32))) * (1 - split);
      core.position.copy(halo.position);
      core.scale.setScalar(Math.max(0.115, 3.8 * radius));
      core.material.opacity = (1 - split) * (1 - ramp(radius, 0.01, 0.095));
      arc.line.visible = t < 53 || wide;
      arc.line.material.opacity = 0.23 * (1 - track) * (wide ? 1 : 1 - ramp(t, 33, 53));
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
        for (let i = 0; i < tracks.length; i++) {
          const offset = i / 64 - 1;
          const o = tracks[i](time);
          const radial = o.r + offset * STAR_RADIUS * tide * (1 - ramp(t, 30, 42));
          spine[2 * i] = radial * cos(o.phi + angle);
          spine[2 * i + 1] = -radial * sin(o.phi + angle);
        }
        const seeds = run[0].samples;
        const thickness = (1 + 0.3 * log(1 + Math.abs(time) / 1000)) / Math.sqrt(length);
        for (let i = 0, j = 0; i < seeds.length; i += 7, j += 3) {
          const f = MathUtils.clamp((seeds[i + 2] / STAR_RADIUS + 1) * 64, 0, 127.999);
          const k = Math.floor(f) * 2;
          const a = f % 1;
          const dy = seeds[i],
            dz = seeds[i + 1];
          stream.positions[j] =
            (lerp(spine[k], spine[k + 2], a) + dz * thickness * sin(phi)) * scale;
          stream.positions[j + 1] = dy * thickness * scale;
          stream.positions[j + 2] =
            (lerp(spine[k + 1], spine[k + 3], a) + dz * thickness * cos(phi)) * scale;
          const energy = f / 128;
          stream.colors[j] = 1;
          stream.colors[j + 1] = 0.66 - 0.43 * energy;
          stream.colors[j + 2] = 0.34 - 0.28 * energy;
        }
        stream.material.opacity = (0.015 + 0.11 * ramp(t, 36, 64)) * split * (1 - fade);
        stream.update();
      }
      const next = run.findIndex((frame) => frame.day >= day);
      const hi = next < 0 ? run.length - 1 : Math.max(2, next);
      const a = run[hi - 1],
        b = run[hi];
      const blend = ramp(day, a.day, b.day);
      deposit(sheets[0], a, day, scale, fade * (1 - blend));
      deposit(sheets[1], b, day, scale, fade * blend);
      return { eye, target };
    },
  };
}
