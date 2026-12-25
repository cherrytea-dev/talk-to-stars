import type { StellarIrradiation } from "../stellar/stellarIrradiation";
import { stellarTopologyTargetId } from "../stellar/stellarSystemTargets";

type Response =
  | Omit<
      Extract<StellarIrradiation, { kind: "pulsed-beam" }>,
      "sourceObjectId" | "spinPeriodSeconds"
    >
  | Omit<Extract<StellarIrradiation, { kind: "heated-face" }>, "sourceObjectId">;

interface IrradiationStudy {
  systemId: string;
  pulsarId: string;
  companionId: string;
  playLabel: string;
  summary: string;
  response: Response;
  rocheFill?: number;
  playbackRate?: { daysPerSecond: number; apply: "always" | "at-default-speed" };
  companionOrbit?: {
    periodDays: number;
    pulsarMassSolar: number;
    companionMassSolar: number;
    nightTemperatureKelvin: number;
    sourceId: string;
    filling: number;
  };
}

export const HZ_HER_RECORD_ID = "xrb:fortin-lmxb:hzher-fa51daaa";
const kz = "xrb:fortin-lmxb:kztra-31758b88";
const widow = "atnf:J1959+2048";
const studies: IrradiationStudy[] = [
  {
    systemId: HZ_HER_RECORD_ID + ":system",
    pulsarId: HZ_HER_RECORD_ID + ":compact",
    companionId: HZ_HER_RECORD_ID + ":donor",
    playLabel: "Play Her X-1 rotation",
    summary:
      "Now pauses with an X-ray beam on HZ Herculis. Press Play to rotate Her X-1 and watch its heated face brighten and fade.",
    response: {
      kind: "pulsed-beam",
      visualPeriodFloor: 8,
      visualSpotGain: 0.95,
      incidentIntensity: 0.28,
      pulseFraction: 0.002,
      description:
        "Two opposing cones illustrate a two-pole X-ray pulse-profile model. Visual slows the spin to eight seconds and enhances the heated face at contact. Scientific uses the catalogue spin and weak optical response. Beam geometry, phase and display contrast are illustrative.",
      sources: [
        {
          label: "Blum & Kraus · two-pole pulse profiles",
          url: "https://arxiv.org/abs/astro-ph/9909449",
        },
        {
          label: "Orbital optical photometry",
          url: "https://academic.oup.com/mnras/article/418/1/437/961848",
        },
        {
          label: "Time-resolved spectrophotometry of HZ Her",
          url: "https://www.osti.gov/servlets/purl/6780537",
        },
      ],
    },
  },
  {
    systemId: kz + ":system",
    pulsarId: kz + ":compact",
    companionId: kz + ":donor",
    rocheFill: 1,
    playbackRate: { daysPerSecond: 1 / 86400, apply: "always" },
    playLabel: "Play 4U 1626-67 rotation",
    summary:
      "Watch the beam cross the compact white-dwarf donor. In Visual the heated face brightens as each pole crosses it. Most reprocessed light comes from the accretion disk.",
    response: {
      kind: "pulsed-beam",
      visualPeriodFloor: 0,
      visualSpotGain: 0.35,
      incidentIntensity: 0.1,
      pulseFraction: 0.001,
      description:
        "An optical sideband supports X-ray reprocessing on the donor. The disk dominates the observed signal. Visual enhances the donor’s disk brightening and the moving footprint. Scientific shows the weak optical response. Both modes use the catalogue spin at real time. Pole geometry, phase and spot contrast are illustrative.",
      sources: [
        {
          label: "SALT · optical pulse reprocessing",
          url: "https://academic.oup.com/mnras/article/458/2/1302/2589010",
        },
        { label: "High-speed optical photometry", url: "https://arxiv.org/abs/astro-ph/9706049" },
      ],
    },
  },
  {
    systemId: widow,
    pulsarId: widow,
    companionId: widow + ":companion",
    companionOrbit: {
      periodDays: 9.17 / 24,
      pulsarMassSolar: 1.4,
      companionMassSolar: 0.025,
      nightTemperatureKelvin: 2900,
      sourceId: "reynolds-2007",
      filling: 0.82,
    },
    playbackRate: { daysPerSecond: 1 / 24, apply: "at-default-speed" },
    playLabel: "Play Black Widow orbit",
    summary: "Watch the companion turn its heated hemisphere into view during the 9.17-hour orbit.",
    response: {
      kind: "heated-face",
      incidentIntensity: 4,
      description:
        "Pulsar irradiation heats the facing hemisphere throughout the orbit. The observed optical flux varies by a factor of about 30–40 over an orbit. The display compresses the contrast and illustrates the orbital orientation and phase. The size uses 82% Roche filling and representative masses of 1.4 and 0.025 solar masses.",
      sources: [
        {
          label: "Reynolds et al. · optical light curve and heating model",
          url: "https://academic.oup.com/mnras/article/379/3/1117/1041239",
        },
      ],
    },
  },
];

const byTarget = new Map(
  studies.flatMap((study) =>
    [study.systemId, study.pulsarId, study.companionId, irradiationOverviewId(study)].map(
      (id) => [id, study] as const,
    ),
  ),
);

export function irradiationOverviewId(study: IrradiationStudy) {
  return study.pulsarId === study.systemId
    ? stellarTopologyTargetId(study.systemId, "inner-barycentre")
    : study.systemId;
}

export function irradiationStudyFor(id: string) {
  return byTarget.get(id);
}

export function companionIrradiation(
  study: IrradiationStudy,
  spinPeriodSeconds?: number | null,
): StellarIrradiation | undefined {
  const response = study.response;
  if (response.kind === "heated-face") return { ...response, sourceObjectId: study.pulsarId };
  if (spinPeriodSeconds && spinPeriodSeconds > 0)
    return { ...response, sourceObjectId: study.pulsarId, spinPeriodSeconds };
}
