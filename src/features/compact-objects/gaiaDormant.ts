import rows from "./data/gaiaDormant.json";
import type { CompactBinaryRecord } from "./compactBinarySnapshot";

export const gaiaSources = [
  {
    id: "gaia-dr4-bh",
    label: "ESA Gaia DR4 · bh_two_body_orbit (confidence 1)",
    url: "https://gaia.aip.de/metadata/gaiadr4/bh_two_body_orbit/",
  },
  {
    id: "gaia-bh27",
    label: "El-Badry et al. (2026) · Table 2, joint fit",
    url: "https://arxiv.org/abs/2612.05617",
  },
];
export interface AstrometricOrbit {
  inclination: number;
  node: number;
  argument: number;
  periastronJD: number;
}
export const gaiaBinaries: CompactBinaryRecord[] = rows.map((r) => {
  const name = r.gaia_black_hole_name.replace("-", " ");
  const white = r.notes?.includes("White Dwarf");
  return {
    id: r.gaia_black_hole_name.toLowerCase(),
    name,
    aliases: [r.gaia_black_hole_name, "Gaia DR4 " + r.dr4],
    sourceId: gaiaSources[0].id,
    sourceRow: r.gaia_black_hole_name,
    compactKind: "black-hole",
    confidence: "candidate",
    status: "High-confidence candidate",
    raDegrees: r.ra,
    decDegrees: r.dec,
    distanceParsecs: 1000 / r.parallax,
    distanceBasis: "Inverse DR4 orbital parallax, no tentative bias correction.",
    compactMassSolar: r.m2,
    companionMassSolar: r.m1,
    periodDays: r.period,
    eccentricity: r.eccentricity,
    companionKind: white ? "white-dwarf" : "star",
    spectralType: white ? "White dwarf" : r.notes?.includes("sdB") ? "sdB" : null,
    astrometricOrbit: {
      inclination: r.inclination,
      node: r.pos_ascending_node,
      argument: r.arg_periastron,
      periastronJD: 2451545 + 17.5 * 365.25 + r.t_periastron,
    },
    evidence: {
      massNote:
        "DR4 candidate, inferred dark mass interval " +
        r.m2_lower.toFixed(2) +
        "–" +
        r.m2_upper.toFixed(2) +
        " M☉.",
      bpRp: String(r.bp_rp),
    },
  };
});
gaiaBinaries.push({
  id: "gaia-bh27",
  name: "Gaia BH27",
  aliases: [],
  sourceId: "gaia-bh27",
  sourceRow: "Table 2",
  compactKind: "black-hole",
  confidence: "secure",
  status: "Dynamical solution · preprint",
  raDegrees: 264.28527987,
  decDegrees: 24.33983412,
  distanceParsecs: 129.4,
  distanceBasis: "Joint ground and Gaia astrometry (129.4 ± 1.3 pc).",
  compactMassSolar: 8.88,
  companionMassSolar: 1.1,
  periodDays: 5945,
  eccentricity: 0.13,
  companionKind: "white-dwarf",
  spectralType: "DQH magnetic white dwarf",
  radiusSolar: 0.00673,
  temperatureKelvin: 16260,
  astrometricOrbit: { inclination: 52.6, node: 201.9, argument: 237.6, periastronJD: 2457104 },
  evidence: {
    massNote:
      "Dynamical dark mass ±0.26 M☉. An unresolved compact companion to the black hole is possible.",
  },
});
