import { Matrix3, type Node } from "three/webgpu";
import { Break, If, Loop, exp, float, int, mix, uniform, vec3 } from "three/tsl";
import type { ResolvedStarVisual } from "./resolvedStarVisual";
import { innerLagrangePoint, rochePotential } from "../../features/compact-objects/rocheGeometry";

type VectorNode = Node<"vec3">;
type FloatNode = Node<"float">;

/** Finite emitter intersections in binary separation units, donor at the origin. */
function donorSurface(radius: number, rocheRatio?: number) {
  const roche = rocheRatio !== undefined;
  const bound = roche ? innerLagrangePoint(rocheRatio) : radius;
  const mu = roche ? 1 / (1 + rocheRatio) : 0;
  const critical = roche ? rochePotential(rocheRatio, bound, 0, 0) : 0;
  const potential = (p: VectorNode) =>
    float(mu - 1)
      .div(p.length().max(1e-8))
      .sub(float(mu).div(p.sub(vec3(1, 0, 0)).length()))
      .sub(p.x.sub(mu).pow(2).add(p.z.pow(2)).mul(0.5));
  function intersect(p: VectorNode, dir: VectorNode, length: FloatNode) {
    const hit = float(-1).toVar();
    const along = p.dot(dir).negate();
    const delta = float(bound * bound).sub(p.cross(dir).length().pow(2));
    If(delta.greaterThan(0), () => {
      const half = delta.sqrt();
      const enter = along.sub(half).max(0);
      const leave = along.add(half).min(length);
      If(leave.greaterThan(enter), () => {
        if (!roche) {
          hit.assign(enter);
          return;
        }
        // The bounding sphere encloses the donor's connected critical lobe.
        // Locate an interior bracket even for a grazing chord, then bisect the
        // first surface. The same Roche potential defines the rasterised figure.
        const lo = enter.toVar(),
          hi = leave.toVar();
        Loop(12, () => {
          const a = mix(lo, hi, 1 / 3).toVar(),
            b = mix(lo, hi, 2 / 3).toVar();
          If(potential(p.add(dir.mul(a))).lessThan(potential(p.add(dir.mul(b)))), () => {
            hi.assign(b);
          }).Else(() => {
            lo.assign(a);
          });
        });
        const inside = lo.add(hi).mul(0.5).toVar();
        If(potential(p.add(dir.mul(inside))).lessThanEqual(critical), () => {
          lo.assign(enter);
          hi.assign(inside);
          Loop(13, () => {
            const t = mix(lo, hi, 0.5).toVar();
            If(potential(p.add(dir.mul(t))).lessThanEqual(critical), () => {
              hi.assign(t);
            }).Else(() => {
              lo.assign(t);
            });
          });
          hit.assign(hi);
        });
      });
    });
    return hit;
  }
  function normal(p: VectorNode) {
    if (!roche) return p.normalize();
    const toCompanion = p.sub(vec3(1, 0, 0));
    return p
      .mul(float(1 - mu).div(p.length().max(1e-8).pow(3)))
      .add(toCompanion.mul(float(mu).div(toCompanion.length().pow(3))))
      .sub(vec3(p.x.sub(mu), 0, p.z))
      .normalize();
  }
  return { bound, intersect, normal };
}

export function createBinarySceneTransfer(
  volume: {
    center: VectorNode;
    extent: VectorNode;
    grid: VectorNode;
    field(uvw: VectorNode): { rgb: VectorNode; extinction: FloatNode };
  },
  frame: { x: VectorNode; y: VectorNode; z: VectorNode },
  referenceScale: number,
  coreRadius: number,
  rsInSeparation: number,
  donorRadius: number,
  sampleStar: ResolvedStarVisual["samplePhotosphere"],
  rocheRatio?: number,
) {
  const donor = donorSurface(donorRadius, rocheRatio);
  const pairToStar = uniform(new Matrix3());
  const rs = uniform(rsInSeparation);
  const inPair = (p: VectorNode) => vec3(p.dot(frame.x), p.dot(frame.y), p.dot(frame.z)).mul(rs);
  // Both the sampled medium and the donor vanish inside this radius. There
  // can still be thermal emission from the thin disk in that same region.
  const nearRs = float(Math.min(coreRadius * 0.16, 1 - donor.bound) * 0.99).div(rs);
  const farRs = volume.center
    .abs()
    .add(volume.extent.mul(0.5))
    .length()
    .mul(referenceScale)
    .max(1 + donor.bound)
    .mul(1.001)
    .div(rs);
  function integrate(
    start: VectorNode,
    end: VectorNode,
    light: VectorNode,
    transmission: FloatNode,
  ) {
    const a = inPair(start).toVar(),
      leg = inPair(end.sub(start)).toVar();
    const distance = leg.length().toVar();
    const dir = leg.div(distance.max(1e-12)).toVar();
    const fromDonor = a.add(vec3(1, 0, 0)).toVar();
    const star = sampleStar ? donor.intersect(fromDonor, dir, distance) : float(-1);
    const limit = star.greaterThanEqual(0).select(star, distance);
    // Slab clipping in the actual SPH texture coordinates. Only occupied
    // parts of a chord incur marching cost, including the last outbound chord.
    const uv = a.div(referenceScale).sub(volume.center).div(volume.extent).add(0.5).toVar();
    const du = dir.div(volume.extent.mul(referenceScale)).toVar();
    const sign = du.sign();
    const inv = sign.add(vec3(1).sub(sign.abs())).div(du.abs().max(1e-12));
    const t0 = uv.negate().mul(inv),
      t1 = vec3(1).sub(uv).mul(inv);
    const lower = t0.min(t1),
      upper = t0.max(t1);
    const lo = lower.x.max(lower.y).max(lower.z).max(0).toVar();
    const hi = upper.x.min(upper.y).min(upper.z).min(limit).toVar();
    If(hi.greaterThan(lo), () => {
      const rate = du.mul(volume.grid).abs();
      const count = int(
        hi.sub(lo).mul(rate.x.max(rate.y).max(rate.z)).ceil().clamp(1, 256),
      ).toVar();
      const step = hi.sub(lo).div(float(count)).toVar();
      Loop({ start: 0, end: count, type: "int" }, ({ i }) => {
        const t = lo.add(float(i).add(0.5).mul(step));
        const medium = volume.field(uv.add(du.mul(t)));
        const atten = exp(medium.extinction.mul(step.div(referenceScale)).negate()).toVar();
        light.addAssign(medium.rgb.mul(transmission).mul(float(1).sub(atten)));
        transmission.mulAssign(atten);
        If(transmission.lessThan(0.005), () => {
          Break();
        });
      });
    });
    if (sampleStar)
      If(star.greaterThanEqual(0), () => {
        const p = fromDonor.add(dir.mul(star)).toVar();
        const n = donor.normal(p).toVar();
        light.addAssign(
          sampleStar(pairToStar.mul(p.normalize()), pairToStar.mul(n), n.dot(dir).negate()).mul(
            transmission,
          ),
        );
        transmission.assign(0);
      });
  }
  return { nearRs, farRs, integrate, pairToStar, rs };
}
