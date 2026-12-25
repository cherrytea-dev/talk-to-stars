import { Group, MathUtils, PerspectiveCamera, Vector3 } from "three/webgpu";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { QUASAR_CLOSE_DIRECTION, QUASAR_INNER_AXIS } from "../../features/extragalactic/quasarAtlasView";
import { QUASAR_HOST } from "../../features/extragalactic/quasarHost";
import { getGalaxyReconstructionProfile } from "../../features/extragalactic/galaxyReconstruction";
import { icrsDistanceToDisplayPosition } from "../../features/stellar/coordinates";
import { createGalaxyReconstructionVisual } from "./galaxyReconstructionVisual";
import { createQuasarInnerEngine } from "./quasarInnerEngine";
import { createQuasarNucleusVisual } from "./quasarNucleusVisual";

const DIAMETER = 10;
const ORIGIN = new Vector3();
export type QuasarLabView = "observer" | "oblique" | "approach" | "engine";

export function createQuasarLabScene(camera: PerspectiveCamera, controls: OrbitControls) {
  const galaxy = createGalaxyReconstructionVisual(QUASAR_HOST, getGalaxyReconstructionProfile(QUASAR_HOST)!);
  const nucleus = createQuasarNucleusVisual();
  const root = new Group();
  galaxy.root.scale.setScalar(DIAMETER);
  nucleus.root.visible = true;
  const engine = createQuasarInnerEngine();
  // Compress the galactic and nuclear distance scales for interactive navigation.
  engine.root.scale.setScalar(0.16);
  root.add(galaxy.root, nucleus.root, engine.root);

  const radial = icrsDistanceToDisplayPosition(
    QUASAR_HOST.raDegrees,
    QUASAR_HOST.decDegrees,
    1,
  ).normalize();
  const east = icrsDistanceToDisplayPosition(QUASAR_HOST.raDegrees + 90, 0, 1).normalize();
  const north = new Vector3().crossVectors(radial, east).normalize();
  const observer = radial.clone().negate();
  const closeDirection = QUASAR_CLOSE_DIRECTION;
  const closeUp = QUASAR_INNER_AXIS.clone().applyAxisAngle(closeDirection, -0.25);
  const closeDistance = 0.44;
  engine.align(QUASAR_INNER_AXIS);
  let started: number | undefined;
  const cancelApproach = () => {
    started = undefined;
  };
  controls.addEventListener("start", cancelApproach);
  return {
    root,
    setTilt: nucleus.setTilt,
    setView(view: QuasarLabView) {
      controls.target.copy(ORIGIN);
      controls.minDistance = 0.12;
      controls.maxDistance = 115;
      camera.up.copy(view === "engine" ? closeUp : north);
      camera.position.copy(view === "engine" ? closeDirection : observer);
      if (view === "oblique") camera.position.applyAxisAngle(north, Math.PI / 3);
      camera.position.multiplyScalar(view === "approach" ? 95 : view === "engine" ? closeDistance : 17);
      controls.update();
      started = view === "approach" ? performance.now() : undefined;
    },
    update(time: number, height: number) {
      if (started !== undefined) {
        const t = MathUtils.smoothstep((time - started) / 6500, 0, 1);
        const localView = MathUtils.smoothstep(t, 0.38, 0.9);
        camera.up.copy(north).lerp(closeUp, localView).normalize();
        camera.position.copy(observer).lerp(closeDirection, localView).normalize()
          .multiplyScalar(95 * (closeDistance / 95) ** t);
        controls.update();
        if (t === 1) started = undefined;
      }
      const distance = Math.max(camera.position.length(), 0.001);
      const pixels =
        (DIAMETER * height) / (2 * distance * Math.tan(MathUtils.degToRad(camera.fov / 2)));
      const hostWeight = MathUtils.smoothstep(distance, 0.85, 4.2);
      galaxy.root.visible = hostWeight > 0;
      if (galaxy.root.visible) galaxy.updateAppearance(hostWeight, distance / DIAMETER, pixels);
      nucleus.root.visible = hostWeight > 0;
      if (nucleus.root.visible) nucleus.update(ORIGIN, DIAMETER, pixels, hostWeight);
      engine.update(time, 1 - hostWeight, camera.position.dot(QUASAR_INNER_AXIS), pixels * (2 * engine.root.scale.x / DIAMETER));
    },
    dispose() {
      controls.removeEventListener("start", cancelApproach);
      root.removeFromParent();
      engine.dispose();
      galaxy.dispose();
      nucleus.dispose();
    },
  };
}
