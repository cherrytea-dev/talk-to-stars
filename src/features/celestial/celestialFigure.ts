export type CelestialFigureUnit = "km" | "solar-radius" | "ratio";
export type CelestialFigureEvidenceStatus = "Observed" | "Derived" | "Illustrative";

export interface CelestialFigureEvidence {
  status: CelestialFigureEvidenceStatus;
  basis: string;
  sourceUrl?: string;
}

export interface CelestialSemiAxes {
  /** Body-fixed +X: the longest equatorial semi-axis. */
  equatorialMajor: number;
  /** Body-fixed +Y: the rotation/polar semi-axis. */
  polar: number;
  /** Body-fixed +Z: the second equatorial semi-axis. */
  equatorialMinor: number;
}

export type CelestialFigureDefinition =
  | {
      kind: "sphere";
      evidence: CelestialFigureEvidence;
    }
  | {
      kind: "oblate-spheroid";
      unit: Exclude<CelestialFigureUnit, "ratio">;
      equatorialRadius: number;
      polarRadius: number;
      evidence: CelestialFigureEvidence;
    }
  | {
      kind: "triaxial-ellipsoid";
      unit: Exclude<CelestialFigureUnit, "ratio">;
      semiAxes: CelestialSemiAxes;
      evidence: CelestialFigureEvidence;
    }
  | {
      kind: "procedural-irregular";
      unit: "ratio";
      profileId: string;
      axisRatios: CelestialSemiAxes;
      evidence: CelestialFigureEvidence & { status: "Illustrative" };
    };

export interface ResolvedCelestialFigure {
  kind: CelestialFigureDefinition["kind"];
  /** Ratios relative to the catalogue's canonical reference radius. */
  axisRatios: CelestialSemiAxes;
  /** Render-space semi-axes using X=equatorial major, Y=polar, Z=equatorial minor. */
  displaySemiAxes: CelestialSemiAxes;
  referenceRadius: number;
  equivalentRadius: number;
  boundingRadius: number;
  evidence?: CelestialFigureEvidence;
}

const SPHERE_AXES: CelestialSemiAxes = {
  equatorialMajor: 1,
  polar: 1,
  equatorialMinor: 1,
};

/**
 * Converts a physical figure into renderer axes without changing the catalogue's
 * canonical size convention. Display modes may change `displayRadius`, but the
 * returned axis ratios remain invariant.
 */
export function resolveCelestialFigure(
  definition: CelestialFigureDefinition | undefined,
  referenceRadius: number,
  displayRadius: number,
): ResolvedCelestialFigure {
  assertPositiveFinite(referenceRadius, "reference radius");
  assertPositiveFinite(displayRadius, "display radius");

  const physicalAxes = getPhysicalAxes(definition);
  const axisRatios =
    !definition || definition.kind === "sphere"
      ? SPHERE_AXES
      : definition.kind === "procedural-irregular"
        ? physicalAxes
        : mapAxes(physicalAxes, (axis) => axis / referenceRadius);
  const displaySemiAxes = mapAxes(axisRatios, (ratio) => ratio * displayRadius);

  return {
    kind: definition?.kind ?? "sphere",
    axisRatios,
    displaySemiAxes,
    referenceRadius: displayRadius,
    equivalentRadius: geometricMean(displaySemiAxes),
    boundingRadius: Math.max(
      displaySemiAxes.equatorialMajor,
      displaySemiAxes.polar,
      displaySemiAxes.equatorialMinor,
    ),
    evidence: definition?.evidence,
  };
}

export function getCelestialFigureAxisRatios(
  definition: CelestialFigureDefinition | undefined,
  referenceRadius: number,
) {
  return resolveCelestialFigure(definition, referenceRadius, 1).displaySemiAxes;
}

function getPhysicalAxes(definition: CelestialFigureDefinition | undefined): CelestialSemiAxes {
  if (!definition || definition.kind === "sphere") return SPHERE_AXES;
  if (definition.kind === "oblate-spheroid") {
    assertPositiveFinite(definition.equatorialRadius, "equatorial radius");
    assertPositiveFinite(definition.polarRadius, "polar radius");
    return {
      equatorialMajor: definition.equatorialRadius,
      polar: definition.polarRadius,
      equatorialMinor: definition.equatorialRadius,
    };
  }

  const axes =
    definition.kind === "triaxial-ellipsoid" ? definition.semiAxes : definition.axisRatios;
  assertPositiveFinite(axes.equatorialMajor, "equatorial-major semi-axis");
  assertPositiveFinite(axes.polar, "polar semi-axis");
  assertPositiveFinite(axes.equatorialMinor, "equatorial-minor semi-axis");
  if (axes.equatorialMajor < axes.equatorialMinor) {
    throw new Error("Celestial figure equatorialMajor must not be smaller than equatorialMinor.");
  }
  return axes;
}

function mapAxes(axes: CelestialSemiAxes, map: (value: number) => number): CelestialSemiAxes {
  return {
    equatorialMajor: map(axes.equatorialMajor),
    polar: map(axes.polar),
    equatorialMinor: map(axes.equatorialMinor),
  };
}

function geometricMean(axes: CelestialSemiAxes) {
  return Math.cbrt(axes.equatorialMajor * axes.polar * axes.equatorialMinor);
}

function assertPositiveFinite(value: number, label: string) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Celestial figure ${label} must be a positive finite number.`);
  }
}
