import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RenderTarget,
  Scene,
  Vector3,
  WebGPURenderer,
  type BufferGeometry,
  type Material,
} from "three/webgpu";
import { createOrbitTrailGeometry } from "../../../src/engine/rendering/orbitTrailGeometry";
import { createOrbitTrailMaterial } from "../../../src/engine/rendering/orbitTrailMaterial";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../../src/features/atlas/atlasVisualPreferences";

export async function sampleTrailCameraClearance(forceWebGL: boolean) {
  const renderer = new WebGPURenderer({ forceWebGL, logarithmicDepthBuffer: true });
  renderer.setSize(128, 128);
  await renderer.init();
  const target = new RenderTarget(128, 128);
  renderer.setRenderTarget(target);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.0001, 100);
  const path = Array.from({ length: 129 }, (_, index) => {
    const angle = (index / 128) * Math.PI * 2;
    return new Vector3(Math.cos(angle) * 4, Math.sin(angle) * 4, 0);
  });
  const crossing = path[16];
  camera.position.copy(crossing).add(new Vector3(0, 0, 8));
  camera.lookAt(crossing);
  const geometry = createOrbitTrailGeometry(
    path,
    path[32],
    new Color("white"),
    {
      ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
      trailEnabled: true,
      trailLengthPercent: 25,
      trailTaper: 0,
      trailFade: 0,
    },
    0.4,
    camera.position,
  );
  const original = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const guarded = createOrbitTrailMaterial(0.62);
  const trail = new Mesh<BufferGeometry, Material>(geometry, original);
  scene.add(trail);
  const countBrightPixels = async (distance: number) => {
    // Move the camera without rebuilding the ribbon, as happens between
    // the runtime's throttled uploads during a Fly to approach.
    camera.position.copy(crossing).add(new Vector3(0, 0, distance));
    await renderer.renderAsync(scene, camera);
    const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, 128, 128);
    let bright = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index] > 80 && pixels[index + 1] > 80 && pixels[index + 2] > 80) bright++;
    }
    return bright;
  };
  try {
    const originalFar = await countBrightPixels(8);
    const originalNear = await countBrightPixels(0.01);
    trail.material = guarded;
    const guardedFar = await countBrightPixels(8);
    const guardedNear = await countBrightPixels(0.01);
    return { originalFar, originalNear, guardedFar, guardedNear };
  } finally {
    geometry.dispose();
    original.dispose();
    guarded.dispose();
    target.dispose();
    renderer.dispose();
  }
}
