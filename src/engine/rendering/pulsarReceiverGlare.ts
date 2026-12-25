import { MathUtils, Vector3, type PerspectiveCamera } from "three/webgpu";

export function createPulsarReceiverGlare() {
  const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const sourceInView = new Vector3();
  let illuminated = false;
  let lastEntry = -Infinity;
  function reset() {
    illuminated = false;
    lastEntry = -Infinity;
  }
  return {
    reset,
    update(
      rendererSeconds: number,
      camera: PerspectiveCamera,
      toCamera: Vector3,
      axis: Vector3,
      length: number,
      halfAngle: number,
      minDistance = 0,
    ) {
      if (reducedMotion?.matches) {
        reset();
        return 0;
      }
      const distance = toCamera.length();

      const axialCos = Math.abs(toCamera.dot(axis)) / (distance || 1);
      // Use the actual viewport. In a binary overview the camera looks at
      // the barycentre, so the pulsar can be well away from the reticle.
      camera.updateWorldMatrix(true, false);
      sourceInView.copy(toCamera).negate().transformDirection(camera.matrixWorldInverse);
      const halfHeight =
        -sourceInView.z * Math.tan(MathUtils.degToRad(camera.getEffectiveFOV() / 2));
      const onScreen =
        Math.abs(sourceInView.y) < halfHeight &&
        Math.abs(sourceInView.x) < halfHeight * camera.aspect;
      const inBeam =
        distance > 0 &&
        distance >= minDistance &&
        distance * axialCos <= length &&
        axialCos > Math.cos(halfAngle) &&
        onScreen;
      if (inBeam && !illuminated && rendererSeconds - lastEntry >= 1.5) lastEntry = rendererSeconds;
      illuminated = inBeam;
      const age = rendererSeconds - lastEntry;
      if (!onScreen || age < 0 || age >= 0.55) return 0;
      return 0.7 * MathUtils.smoothstep(age, 0, 0.09) * (1 - MathUtils.smoothstep(age, 0.09, 0.55));
    },
  };
}
