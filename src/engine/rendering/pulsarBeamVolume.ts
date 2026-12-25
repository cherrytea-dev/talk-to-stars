import type { Node, Texture } from "three/webgpu";
import {
  Fn,
  Loop,
  float,
  highpModelViewMatrix,
  mat3,
  min,
  positionView,
  positionViewDirection,
  smoothstep,
  texture,
  vec3,
} from "three/tsl";

export const pulsarBeamColor = () => vec3(0.35, 0.72, 1);

/** Integrate the angular emission map from the far cone wall towards the eye.
 * All samples are relative to the pole tip, in units of the full beam length. */
export function pulsarBeamColumn(options: {
  farWall: Node<"vec3">;
  worldLength: number | Node<"float">;
  slope: number;
  beamMap: Texture;
  visual: Node<"bool">;
  poleSign?: Node<"float">;
  envelope?: { innerSlope: number; peakSlope: number };
  axialFade?: (along: Node<"float">) => Node<"float">;
  transmission?: (point: Node<"vec3">) => Node<"float">;
}) {
  const { slope, envelope, transmission } = options;
  return Fn(() => {
    const ray = mat3(highpModelViewMatrix).transpose().mul(positionViewDirection).normalize();
    const span = min(
      positionView.length().div(options.worldLength),
      min(ray.y.abs().max(0.001).reciprocal(), float(2 * slope).div(ray.xz.length().max(0.001))),
    );
    const step = span.div(32).toVar();
    const sample = options.farWall.add(ray.mul(step.mul(0.5))).toVar();
    const column = float(0).toVar();
    Loop(32, () => {
      const along = sample.y.mul(options.poleSign ?? -1).toVar();
      const width = along.max(0.001);
      const tangent = sample.xz.length().div(width);
      const profile = envelope
        ? smoothstep(envelope.innerSlope, envelope.peakSlope, tangent).mul(
            smoothstep(envelope.peakSlope, slope, tangent).oneMinus(),
          )
        : options.visual.select(
            texture(options.beamMap, sample.xz.div(width.mul(2 * slope)).add(0.5)).level(float(0))
              .r,
            smoothstep(0, slope, tangent).oneMinus(),
          );
      const fade = options.axialFade?.(along) ?? along.clamp(0, 1).oneMinus().pow(1.5);
      const density = profile.mul(fade).div(along.max(0.08)).mul(along.greaterThan(0).select(1, 0));
      column.addAssign(transmission ? density.mul(transmission(sample)) : density);
      sample.addAssign(ray.mul(step));
    });
    return column.mul(step);
  })();
}
