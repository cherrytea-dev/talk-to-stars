import type { BlackHoleMetadata } from "../cosmos/blackHoleTypes";

/** Electromagnetic pair membership is independent of a fitted two-body orbit. */
export interface BlackHolePairRecord {
  id: string;
  name: string;
  aliases: readonly string[];
  host: { id: string; name: string };
  association: "dual-nucleus" | "binary-candidate";
  binding: "unknown" | "candidate" | "bound";
  source: { id: string; label: string; url: string; locator: string };
  distanceParsecs: number | null;
  publishedSeparationParsecs: number;
  observation?: {
    anchor: { raDegrees: number; decDegrees: number; sourceUrl: string };
    distanceNote: string;
    registrationNote: string;
    relativeOffset: { eastMas: number; northMas: number; parsecsPerMas: number; epoch: string };
  };
  note: string;
  components: readonly {
    id: string;
    name: string;
    aliases: readonly string[];
    confidence: "secure" | "candidate";
    mass: { solar: number; lowerError: number; upperError: number; note: string } | null;
    position: { raDegrees: number; decDegrees: number } | null;
    activity: BlackHoleMetadata["activity"];
    evidence: BlackHoleMetadata["evidence"];
  }[];
}

/** Reviewed literature extraction; null never becomes a component mass or orbit. */
export const BLACK_HOLE_PAIR_RECORDS: readonly BlackHolePairRecord[] = [
  {
    id: "bh-pair:ngc-7727",
    name: "NGC 7727 black-hole pair",
    aliases: ["NGC 7727", "Arp 222", "NGC7727", "NGC 7727 dual SMBH"],
    host: { id: "ngc-7727", name: "NGC 7727" },
    association: "dual-nucleus",
    binding: "unknown",
    source: {
      id: "voggel-2022-ngc7727",
      label: "Voggel et al. 2022 · NGC 7727 stellar dynamics",
      url: "https://doi.org/10.1051/0004-6361/202140827",
      locator:
        "Table 3 (positions and masses); Sections 1 and 6 (27 Mpc, projected separation, dual nuclei)",
    },
    distanceParsecs: 27_000_000,
    publishedSeparationParsecs: 500,
    note: "Two dynamically detected black holes in merging galactic nuclei. The published separation is approximate and projected. A bound Keplerian binary, line-of-sight separation and orbital period are not established. The host galaxy surface and nuclear star clusters are not reconstructed.",
    components: [
      {
        id: "bh-pair:ngc-7727:nucleus-1",
        name: "NGC 7727 Nucleus 1 black hole",
        aliases: ["NGC 7727 Nucleus 1", "NGC 7727 BH1"],
        confidence: "secure",
        mass: {
          solar: 154_000_000,
          lowerError: 15_000_000,
          upperError: 18_000_000,
          note: "Stellar-dynamical estimate 1.54 (+0.18/-0.15) × 10^8 solar masses; Table 3. Asymmetric published uncertainty is retained without converting it to a symmetric error.",
        },
        position: {
          raDegrees: (23 + 39 / 60 + 53.796 / 3600) * 15,
          decDegrees: -(12 + 17 / 60 + 34.04 / 3600),
        },
        activity: "quiescent-nucleus",
        evidence: "stellar-dynamics",
      },
      {
        id: "bh-pair:ngc-7727:nucleus-2",
        name: "NGC 7727 Nucleus 2 black hole",
        aliases: ["NGC 7727 Nucleus 2", "NGC 7727 BH2"],
        confidence: "secure",
        mass: {
          solar: 6_330_000,
          lowerError: 1_400_000,
          upperError: 3_320_000,
          note: "Stellar-dynamical estimate 6.33 (+3.32/-1.40) × 10^6 solar masses; Table 3. Asymmetric published uncertainty is retained without converting it to a symmetric error.",
        },
        position: {
          raDegrees: (23 + 39 / 60 + 53.679 / 3600) * 15,
          decDegrees: -(12 + 17 / 60 + 30.83 / 3600),
        },
        activity: "accreting",
        evidence: "stellar-dynamics",
      },
    ],
  },
  {
    id: "bh-pair:0402+379",
    name: "0402+379 black-hole binary candidate",
    aliases: ["0402+379", "4C +37.11", "B2 0402+37"],
    host: { id: "0402+379", name: "0402+379" },
    association: "binary-candidate",
    binding: "candidate",
    source: {
      id: "bansal-2017-0402",
      label: "Bansal et al. 2017 · VLBA relative core motion",
      url: "https://arxiv.org/abs/1705.08556",
      locator:
        "Tables 4–5 (relative offsets, epoch and cosmology); Sections III.1 and III.3; C1/C2 core identification",
    },
    // Comoving radial distance, not the luminosity distance or angular-diameter distance.
    distanceParsecs: 242.2e6 / (1 + 0.055),
    observation: {
      anchor: {
        raDegrees: 61.455261964792,
        decDegrees: 38.058954124917,
        sourceUrl: "https://bvid.astrophy.u-bordeaux.fr/source/1493/0402%2B379.html",
      },
      distanceNote:
        "Comoving radial display distance D_C = D_L/(1+z), using D_L = 242.2 Mpc and z = 0.055 (Bansal et al. Table 5; H0=71 km/s/Mpc, Omega_M=0.27, Omega_Lambda=0.73). Relative physical offsets use the separate published 1.06 pc/mas scale; luminosity distance is not used as a physical separation.",
      registrationNote:
        "ICRF3 S/X system direction registered to C1 for display; not an independently measured absolute C1 position. Static core-shift-corrected C2 relative to C1 from Bansal et al. Table 4 at epoch 2000.0; unknown depth is set to zero for the observed projection.",
      relativeOffset: { eastMas: -6.863, northMas: 1.474, parsecsPerMas: 1.06, epoch: "2000.0" },
    },
    publishedSeparationParsecs: 7.3,
    note: "Two resolved radio cores with measured relative motion support a binary interpretation. View the observed sky projection as symbolic radio-core markers. Individual masses are unknown; the approximate 30,000-year period and total mass depend on orbital assumptions. No unique fitted orbit or event-horizon sizes are asserted.",
    components: ["C1", "C2"].map((label) => ({
      id: `bh-pair:0402+379:${label.toLowerCase()}`,
      name: `0402+379 ${label}`,
      aliases: [`4C +37.11 ${label}`],
      confidence: "candidate" as const,
      mass: null,
      position: null,
      activity: "accreting" as const,
      evidence: "radio-core-motion" as const,
    })),
  },
];

export const BLACK_HOLE_PAIRS_BY_ID = new Map(BLACK_HOLE_PAIR_RECORDS.map((r) => [r.id, r]));
export const BLACK_HOLE_PAIR_BY_OBJECT_ID = new Map(
  BLACK_HOLE_PAIR_RECORDS.flatMap((r) => r.components.map((c) => [c.id, r] as const)),
);
