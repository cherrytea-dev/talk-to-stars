import { Color, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from "three/webgpu";
import {
  buildSpacecraftMotionPathSamples,
  createSpacecraftTrajectoryTrail,
} from "../../../src/engine/rendering/spacecraftTrajectoryTrail";
import {
  getActiveSpacecraftMotionPath,
  getSpacecraftMotionTrailDurationDays,
} from "../../../src/engine/rendering/orbitalObservatoryPaths";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../../src/features/atlas/atlasVisualPreferences";
import { SOLAR_OBJECTS_BY_ID } from "../../../src/features/solar/solarCatalog";
import { SPACECRAFT_IDS } from "../../../src/features/solar/spacecraftEphemeris";
import { getDisplayRadius } from "../../../src/features/solar/solarScale";

export async function sampleSpacecraftTrailVisibility(forceWebGL: boolean) {
  const size = 256;
  const renderer = new WebGPURenderer({ forceWebGL, alpha: false, logarithmicDepthBuffer: true });
  renderer.setSize(size, size);
  renderer.setClearColor(new Color("#010207"), 1);
  await renderer.init();
  // Measure display-space pixels, including the renderer's output color transform.
  const readback = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true });
  if (!readback) throw new Error("Cannot read spacecraft trail pixels");
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.000001, 1e6);
  const settings = { ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit, trailEnabled: true };
  const results = [];
  try {
    for (const id of SPACECRAFT_IDS) {
      const timeMs = Date.parse(
        id === "bepicolombo" ? "2026-12-01T12:00:00Z" : "2026-11-14T12:00:00Z",
      );
      const path = getActiveSpacecraftMotionPath(id, timeMs, false);
      if (!path) continue;
      const object = SOLAR_OBJECTS_BY_ID.get(id)!;
      const { startTimeMs, samples } = buildSpacecraftMotionPathSamples(id, path);
      const trail = createSpacecraftTrajectoryTrail(
        id,
        new Color(object.color),
        settings,
        0.00002,
        samples,
      );
      scene.add(trail.mesh);
      const day = (timeMs - startTimeMs) / 86_400_000;
      const headIndex = trail.samples.findIndex((sample) => sample.missionDay >= day);
      const end = trail.samples[headIndex];
      const start = trail.samples[headIndex - 1];
      for (const overview of [true, false]) {
        const position = (sample: typeof start) =>
          overview ? (sample.overviewPosition ?? sample.position) : sample.position;
        const head = position(start)
          .clone()
          .lerp(position(end), (day - start.missionDay) / (end.missionDay - start.missionDay));
        const tangent = position(end).clone().sub(position(start)).normalize();
        const side = new Vector3().crossVectors(tangent, new Vector3(0, 1, 0)).normalize();
        const distance = path.kind === "trajectory" ? 800 : overview ? 0.5 : 0.03;
        camera.position.copy(head).addScaledVector(side, distance);
        camera.lookAt(head);
        const screenHalfWidthPerDistance = (Math.tan((50 * Math.PI) / 360) * 3.5) / size;
        const halfWidth = Math.max(
          getDisplayRadius(object, overview ? "overview" : "true") * 0.2,
          0.00002,
        );
        trail.update(
          day,
          getSpacecraftMotionTrailDurationDays(
            path,
            id,
            timeMs,
            Math.max(30, day * settings.trailLengthPercent * 0.01),
          ),
          halfWidth,
          settings,
          overview,
          screenHalfWidthPerDistance,
        );
        await renderer.renderAsync(scene, camera);
        readback.drawImage(renderer.domElement, 0, 0);
        const pixels = readback.getImageData(0, 0, size, size).data;
        let brightPixels = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 70) brightPixels++;
        }
        results.push({ id, overview, brightPixels });
      }
      scene.remove(trail.mesh);
      trail.mesh.geometry.dispose();
      trail.mesh.material.dispose();
    }
    return results;
  } finally {
    renderer.dispose();
  }
}
