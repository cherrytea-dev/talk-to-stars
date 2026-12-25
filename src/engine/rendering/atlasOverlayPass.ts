import {
  Line,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from "three/webgpu";

// Layer 1 belongs to invisible pick proxies. Never enable it for either colour pass.
export const ATLAS_OVERLAY_LAYER = 2;

export function markAtlasOverlay(...roots: Object3D[]) {
  for (const root of roots) root.userData.atlasOverlay = true;
}

function isOverlay(object: Object3D) {
  return (
    object.userData.atlasOverlay === true ||
    object.userData.labelAspect !== undefined ||
    object.userData.physicalSurface === false ||
    (object instanceof Line && object.userData.physicalGeometry !== true)
  );
}

type AtlasRenderer = Pick<WebGPURenderer, "render" | "autoClear"> & {
  info: Pick<WebGPURenderer["info"], "autoReset" | "reset">;
};

/** Suppress scene text only during drawing, preserving every LOD/decluttering decision. */
export function renderAtlasScene(
  renderer: AtlasRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  { labelsVisible, unlensedOverlays }: { labelsVisible: boolean; unlensedOverlays: boolean },
) {
  const hiddenLabels: Object3D[] = [];
  if (!labelsVisible) {
    scene.traverseVisible((object) => {
      if (object.userData.labelAspect !== undefined) hiddenLabels.push(object);
    });
    for (const label of hiddenLabels) label.visible = false;
  }
  try {
    if (unlensedOverlays) renderAtlasWithUnlensedOverlays(renderer, scene, camera);
    else renderer.render(scene, camera);
  } finally {
    for (const label of hiddenLabels) label.visible = true;
  }
}

/**
 * The lens may sample only the physical colour pass. Draw every annotation
 * afterward, retaining its ordinary depth test and the original scene graph.
 * Classify descendants every frame so newly built trails/guides inherit their
 * owner's overlay status. Restore all masks, including on GPU/render failure.
 */
export function renderAtlasWithUnlensedOverlays(
  renderer: AtlasRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
) {
  const changed: Array<{ object: Object3D; mask: number }> = [];
  const visit = (object: Object3D, inherited: boolean) => {
    if (!object.visible) return;
    const overlay = inherited || isOverlay(object);
    if (overlay && object.layers.isEnabled(0)) {
      changed.push({ object, mask: object.layers.mask });
      object.layers.disable(0);
      object.layers.enable(ATLAS_OVERLAY_LAYER);
    }
    for (const child of object.children) visit(child, overlay);
  };
  visit(scene, false);
  const cameraMask = camera.layers.mask;
  const autoClear = renderer.autoClear;
  const autoReset = renderer.info.autoReset;
  try {
    renderer.info.autoReset = false;
    renderer.info.reset();
    renderer.render(scene, camera);
    renderer.autoClear = false;
    camera.layers.set(ATLAS_OVERLAY_LAYER);
    renderer.render(scene, camera);
  } finally {
    camera.layers.mask = cameraMask;
    renderer.autoClear = autoClear;
    renderer.info.autoReset = autoReset;
    for (const { object, mask } of changed) object.layers.mask = mask;
  }
}
