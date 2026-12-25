import type { Node } from "three/webgpu";
import {
  abs,
  atan,
  Break,
  cos,
  float,
  If,
  length,
  Loop,
  max,
  min,
  normalize,
  sin,
  sqrt,
} from "three/tsl";
import { SCHWARZSCHILD_RAY_STEP, SCHWARZSCHILD_RAY_STEPS } from "./schwarzschildPhysics";

export interface SchwarzschildSegment {
  p: Node<"vec3">;
  er: Node<"vec3">;
  et: Node<"vec3">;
  u: Node<"float">;
  v: Node<"float">;
  r0: Node<"float">;
}

/** Trace a static observer's ray in units of Rs. Optional callbacks emit shader code only
 * for the relevant transfer model. A ray that exhausts its budget never samples the sky. */
export function traceSchwarzschildGeodesic(
  origin: Node<"vec3">,
  ray: Node<"vec3">,
  lensing: Node<"float">,
  boundaryRs: number,
  onBoundary?: (normal: Node<"vec3">, impact: Node<"float">) => void,
  onSegment?: (segment: SchwarzschildSegment) => void,
  samplingPlane?: Node<"vec3">,
  medium?: {
    nearRs: Node<"float">;
    farRs: Node<"float">;
    visit: (from: Node<"vec3">, to: Node<"vec3">) => void;
  },
) {
  const r0 = length(origin);
  const er0 = normalize(origin);
  const radial = ray.dot(er0);
  const transverse = ray.sub(er0.mul(radial));
  const et0 = transverse.div(max(length(transverse), 0.000001));
  const b = max(r0.mul(length(transverse)).div(sqrt(float(1).sub(lensing.div(r0)))), 0.00001);
  const u = float(1).div(r0).toVar();
  const v = radial.negate().div(b).toVar();
  const phi = float(0).toVar();
  const escaped = float(0).toVar();
  const exitDirection = ray.toVar();

  // In the ray plane er(phi) = er0 cos(phi) + et0 sin(phi). A disk through
  // the origin is crossed at one known angle modulo pi, independent of r.
  function planeCrossings(normal: Node<"vec3">) {
    const height = er0.dot(normal);
    const slope = et0.dot(normal);
    // Select the forward root in (0, pi]. Starting on the plane skips the
    // observer's own intersection. Coplanar rays have no isolated root.
    const cosine = height.equal(0).select(-1, slope.mul(height.sign()).negate());
    return {
      angle: atan(height.abs(), cosine).toVar(),
      isolated: height.abs().add(slope.abs()).greaterThan(0),
    };
  }
  const crossings = samplingPlane ? planeCrossings(samplingPlane) : undefined;
  const shell = medium && {
    lo: float(1).div(medium.farRs),
    hi: float(1).div(medium.nearRs.max(boundaryRs)),
  };
  Loop(SCHWARZSCHILD_RAY_STEPS, () => {
    // Limit radial change near the optical axis; a fixed angular step can
    // otherwise jump across the entire inner volume and light the shadow.
    const h = min(
      SCHWARZSCHILD_RAY_STEP,
      max(0.00001, u.mul(0.08).div(max(abs(v), 0.00001))),
    ).toVar();
    If(v.lessThan(0), () => {
      h.assign(SCHWARZSCHILD_RAY_STEP);
    });
    // Split an RK step at a surface event before checking escape or capture.
    // In particular, the last outgoing step can hit a distant disk and reach
    // infinity in the same interval. Integrating to the hit also gives its
    // actual local ray direction for Doppler transfer.
    const hitsPlane = crossings?.isolated.and(crossings.angle.lessThanEqual(phi.add(h))).toVar();
    if (crossings && hitsPlane) {
      If(hitsPlane, () => {
        h.assign(crossings.angle.sub(phi));
        crossings.angle.addAssign(Math.PI);
      });
    }
    const a = u.mul(u).mul(1.5).mul(lensing).sub(u).toVar();
    const ub = u.add(v.mul(h).mul(0.5)).toVar();
    const vb = v.add(a.mul(h).mul(0.5)).toVar();
    const ab = ub.mul(ub).mul(1.5).mul(lensing).sub(ub).toVar();
    const uc = u.add(vb.mul(h).mul(0.5)).toVar();
    const vc = v.add(ab.mul(h).mul(0.5)).toVar();
    const ac = uc.mul(uc).mul(1.5).mul(lensing).sub(uc).toVar();
    const ud = u.add(vc.mul(h)).toVar();
    const vd = v.add(ac.mul(h)).toVar();
    const ad = ud.mul(ud).mul(1.5).mul(lensing).sub(ud).toVar();
    const nextU = u.add(v.add(vb.mul(2)).add(vc.mul(2)).add(vd).mul(h.div(6))).toVar();
    const nextV = v.add(a.add(ab.mul(2)).add(ac.mul(2)).add(ad).mul(h.div(6))).toVar();
    if (medium && shell) {
      // Clip in inverse radius before escape, so even the final step ending
      // at infinity has two finite endpoints for emission and absorption.
      If(u.min(nextU).lessThan(shell.hi).and(u.max(nextU).greaterThan(shell.lo)), () => {
        const endpoint = (value: Node<"float">, fraction: number) => {
          const clipped = value.clamp(shell.lo, shell.hi);
          const delta = nextU.sub(u);
          const t = value
            .equal(clipped)
            .select(float(fraction), clipped.sub(u).div(delta.equal(0).select(float(1), delta)));
          const at = phi.add(h.mul(t));
          return er0
            .mul(cos(at))
            .add(et0.mul(sin(at)))
            .div(clipped)
            .toVar();
        };
        medium.visit(endpoint(u, 0), endpoint(nextU, 1));
      });
    }
    phi.addAssign(h);
    If(nextU.lessThanEqual(0), () => {
      const exitPhi = phi.sub(h.mul(nextU.div(nextU.sub(u))));
      exitDirection.assign(er0.mul(cos(exitPhi)).add(et0.mul(sin(exitPhi))));
      escaped.assign(1);
      Break();
    });
    If(nextU.greaterThanEqual(1 / boundaryRs), () => {
      if (onBoundary) {
        const hitPhi = phi.sub(h.mul(nextU.sub(1 / boundaryRs).div(nextU.sub(u))));
        onBoundary(er0.mul(cos(hitPhi)).add(et0.mul(sin(hitPhi))), b);
      }
      Break();
    });
    u.assign(nextU);
    v.assign(nextV);
    if (onSegment) {
      const sample = () => {
        const er = er0
          .mul(cos(phi))
          .add(et0.mul(sin(phi)))
          .toVar();
        const et = et0
          .mul(cos(phi))
          .sub(er0.mul(sin(phi)))
          .toVar();
        const r = float(1).div(u);
        const p = er.mul(r).toVar();
        onSegment({ p, er, et, u, v, r0 });
      };
      if (hitsPlane) If(hitsPlane, sample);
      else sample();
    }
  });
  return { escaped, exitDirection };
}
