import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import { equatorialToRendererEcliptic, SOLAR_VISUALS } from "./solarVisualCatalog";

/** Observed or modeled J2000 pole; periods are in hours. Unknown longitude phases are illustrative. */
export interface SolarRotationProfile {
  pole?: readonly [rightAscensionDegrees: number, declinationDegrees: number];
  periodHours: number;
  sourceUrl: string;
  synchronousParentId?: string;
  note?: string;
}

const IAU = "https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc";
const NEW_HORIZONS = "https://doi.org/10.1126/science.aae0030";
const moon = (
  pole: readonly [number, number],
  degreesPerDay: number,
  parent: string,
): SolarRotationProfile => ({
  pole,
  periodHours: Math.abs(8640 / degreesPerDay),
  sourceUrl: IAU,
  synchronousParentId: parent,
  note: "IAU mean pole; short-period variations are omitted. Rotation is aligned with the modeled parent direction.",
});

export const SOLAR_ROTATIONS: Readonly<Record<string, SolarRotationProfile>> = {
  haumea: {
    pole: [282.9, -9.7],
    periodHours: 3.91531,
    sourceUrl: "https://doi.org/10.3847/PSJ/ad26e9",
    note: "Observed pole and period; surface longitude phase is illustrative.",
  },
  vesta: { pole: [309.031, 42.235], periodHours: 8640 / 1617.3329428, sourceUrl: IAU },
  pallas: { pole: [33, -3], periodHours: 8640 / 1105.8036, sourceUrl: IAU },
  hygiea: {
    pole: [319, -46],
    periodHours: 13.82559,
    sourceUrl: "https://doi.org/10.1038/s41550-019-0915-8",
  },
  phobos: moon([317.67071657, 52.88627266], 1128.84475928, "mars"),
  deimos: moon([316.65705808, 53.50992033], 285.16188899, "mars"),
  io: moon([268.05, 64.5], 203.4889538, "jupiter"),
  europa: moon([268.08, 64.51], 101.3747235, "jupiter"),
  ganymede: moon([268.2, 64.57], 50.3176081, "jupiter"),
  callisto: moon([268.72, 64.83], 21.5710715, "jupiter"),
  enceladus: moon([40.66, 83.52], 262.7318996, "saturn"),
  rhea: moon([40.38, 83.55], 79.6900478, "saturn"),
  titan: moon([39.4827, 83.4279], 22.5769768, "saturn"),
  iapetus: moon([318.16, 75.03], 4.5379572, "saturn"),
  titania: moon([257.43, -15.1], -41.3514316, "uranus"),
  triton: {
    ...moon([299.36, 41.17], -61.2572637, "neptune"),
    note: "IAU pole includes the principal precession terms; rotation follows the modeled Neptune direction.",
  },
  styx: { pole: [196, 61], periodHours: 3.24 * 24, sourceUrl: NEW_HORIZONS },
  nix: { pole: [350, 42], periodHours: 1.829 * 24, sourceUrl: NEW_HORIZONS },
  kerberos: { pole: [222, 72], periodHours: 5.31 * 24, sourceUrl: NEW_HORIZONS },
  hydra: { pole: [257, -24], periodHours: 0.4295 * 24, sourceUrl: NEW_HORIZONS },
  eris: {
    periodHours: 15.7859 * 24,
    sourceUrl: "https://doi.org/10.1051/0004-6361/202245234",
    note: "Rotation period is measured; pole and surface phase are unknown.",
  },
  makemake: {
    periodHours: 22.8266,
    sourceUrl: "https://doi.org/10.1051/0004-6361/201935274",
    note: "Candidate double-peaked period; pole and surface phase are unknown.",
  },
  quaoar: {
    periodHours: 8.84,
    sourceUrl: "https://doi.org/10.1051/0004-6361/202348054",
    note: "Approximate photometric period; pole and surface phase are uncertain.",
  },
};

export function hasSolarRotationAxis(id: string): boolean {
  const profile = SOLAR_ROTATIONS[id];
  return profile ? Boolean(profile.pole) : Boolean(SOLAR_VISUALS[id]);
}

export function solarRotationPole(id: string, elapsedDays = 0): Vector3 | undefined {
  const pole = SOLAR_ROTATIONS[id]?.pole;
  if (!pole) return undefined;
  let [ra, dec] = pole;
  if (id === "triton") {
    const n = ((177.85 + (52.316 * elapsedDays) / 36525) * Math.PI) / 180;
    const raTerms = [-32.35, -6.28, -2.08, -0.74, -0.28, -0.11, -0.07, -0.02, -0.01];
    const decTerms = [22.55, 2.1, 0.55, 0.16, 0.05, 0.02, 0.01];
    ra += raTerms.reduce((sum, term, i) => sum + term * Math.sin((i + 1) * n), 0);
    dec += decTerms.reduce((sum, term, i) => sum + term * Math.cos((i + 1) * n), 0);
  }
  return equatorialToRendererEcliptic(ra, dec).normalize();
}

/** Align local +X (the zero-longitude meridian) with the projected parent direction. */
export function synchronousRotation(
  pole: Vector3,
  parentDirection: Vector3,
): Quaternion | undefined {
  const north = pole.clone().normalize();
  const towardParent = parentDirection.clone().addScaledVector(north, -parentDirection.dot(north));
  if (towardParent.lengthSq() < 1e-20) return undefined;
  towardParent.normalize();
  const east = new Vector3().crossVectors(towardParent, north).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(towardParent, north, east));
}
