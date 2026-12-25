/** Relative display intensities for an irradiated stellar surface. */
interface IrradiationBase {
  sourceObjectId: string;
  incidentIntensity: number;
  description: string;
  sources: { label: string; url: string }[];
}

export type StellarIrradiation = IrradiationBase &
  (
    | { kind: "heated-face" }
    | {
        kind: "pulsed-beam";
        spinPeriodSeconds: number;
        pulseFraction: number;
        visualPeriodFloor: number;
        visualSpotGain: number;
      }
  );

/** Boxcar-average the sinusoidal response over the simulation time spanned by the frame. */
export function incidentIntensityAt(
  model: StellarIrradiation,
  simulationTimeMs: number,
  exposureSeconds: number,
) {
  if (model.kind === "heated-face") return model.incidentIntensity;
  const period = model.spinPeriodSeconds;
  const halfWidth = (Math.PI * exposureSeconds) / period;
  const phase = 2 * Math.PI * ((simulationTimeMs % (period * 1000)) / (period * 1000));
  const pulse =
    halfWidth === 0
      ? Math.sin(phase)
      : (Math.sin(phase - halfWidth) * Math.sin(halfWidth)) / halfWidth;
  return model.incidentIntensity * (1 + model.pulseFraction * pulse);
}

/** Disk integral of cosine-weighted incident light from a diffusely emitting sphere. */
export function irradiatedDiskIntensity(incident: number, viewCosine: number) {
  const cosine = Math.max(-1, Math.min(1, viewCosine));
  const angle = Math.acos(cosine);
  const phase = (Math.sin(angle) + (Math.PI - angle) * cosine) / Math.PI;
  return 1 + (2 / 3) * incident * phase;
}

/** Enhanced, slowed optical response for Visual. Either pole can cross the donor.
 * Rise from first contact, then let the display excess decay over about one second.
 * Evaluating phase directly makes pause and low frame rates independent of frame history.
 */
export function visualXrayHeatingGain(phase: number, contactHalfAngle: number) {
  const angle = (((phase % Math.PI) + 1.5 * Math.PI) % Math.PI) - Math.PI / 2;
  const fraction =
    angle < 0 ? 1 + angle / contactHalfAngle : 1 - Math.max(0, angle - contactHalfAngle) / 0.85;
  const t = Math.max(0, Math.min(1, fraction));
  return 3.4 * t * t * (3 - 2 * t);
}
