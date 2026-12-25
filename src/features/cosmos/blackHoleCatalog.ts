import { getImportedBlackHoles } from "../compact-objects/importedBlackHoles";
import { getPairedBlackHoles } from "../compact-objects/importedBlackHolePairs";
import { OBSERVED_PAIR_LANDMARKS } from "../compact-objects/observedPairLandmarks";
import { BLACK_HOLE_PAIR_BY_OBJECT_ID } from "../compact-objects/blackHolePairCatalog";
import { GALACTIC_LANDMARKS, type GalacticLandmark } from "./galacticLandmarks";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "./localGroupCatalog";
import { LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID } from "../extragalactic/localGroupRuntimeCatalogue";
import { CLUSTER_SCALE_GALAXIES_BY_ID } from "../extragalactic/clusterScaleCatalog";
import { LOCAL_VOLUME_GALAXIES_BY_ID } from "../extragalactic/localVolumeRuntimeCatalog";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import { gaiaBinaries, gaiaSources } from "../compact-objects/gaiaDormant";
import type { BlackHoleMetadata } from "./blackHoleTypes";
import type { AtlasLevel } from "../atlas/atlasLevels";

export interface BlackHoleObject extends GalacticLandmark {
  landmarkType: "black-hole";
  massSolar: number;
  physicalRadiusKm: number;
  blackHole: BlackHoleMetadata;
}

export const schwarzschildRadiusKm = (massSolar: number) =>
  (2 * 6.6743e-11 * massSolar * 1.98847e30) / (299_792_458 ** 2 * 1000);

const source = (label: string, url: string) => ({ label, url });
const simbad = (name: string) =>
  source(
    "CDS SIMBAD · ICRS system position",
    `https://simbad.cds.unistra.fr/simbad/sim-id?Ident=${encodeURIComponent(name)}`,
  );

interface Entry {
  candidate?: boolean;
  id: string;
  name: string;
  aliases: string[];
  host: string;
  ra: number;
  dec: number;
  epoch?: string;
  distance?: number;
  distanceNote?: string;
  mass: number;
  uncertainty: number | null;
  massNote?: string;
  activity: BlackHoleMetadata["activity"];
  evidence: BlackHoleMetadata["evidence"];
  companion?: string;
  period?: number;
  summary: string;
  sources: GalacticLandmark["sources"];
}

const entries: readonly Entry[] = [
  {
    id: "cygnus-x-1",
    name: "Cygnus X-1",
    aliases: ["Cyg X-1", "HDE 226868", "HD 226868"],
    host: "milky-way",
    ra: 299.5903156,
    dec: 35.2016068,
    distance: 2220,
    distanceNote: "Radio parallax: 2.22 (+0.18/−0.17) kpc (Miller-Jones et al. 2021).",
    mass: 21.2,
    uncertainty: 2.2,
    activity: "accreting",
    evidence: "binary-dynamics",
    companion: "HDE 226868 · blue supergiant",
    period: 5.599829,
    summary: "An accreting stellar-mass black hole with a blue-supergiant companion in Cygnus.",
    sources: [
      source(
        "Miller-Jones et al. 2021 · radio distance and dynamical mass",
        "https://arxiv.org/abs/2102.09091",
      ),
      simbad("Cyg X-1"),
    ],
  },
  {
    id: "gaia-bh1",
    name: "Gaia BH1",
    aliases: ["Gaia DR3 4373465352415301632"],
    host: "milky-way",
    ra: 262.17120816,
    dec: -0.58109202,
    epoch: "J2016.0",
    distance: 477,
    distanceNote:
      "Approximately 477 pc from the joint Gaia astrometric and radial-velocity solution.",
    mass: 9.62,
    uncertainty: 0.18,
    activity: "dormant",
    evidence: "astrometry-and-radial-velocities",
    companion: "Sun-like G star",
    period: 185.59,
    summary: "A nearby dormant black hole detected through the motion of its Sun-like companion.",
    sources: [
      source("El-Badry et al. 2023 · Gaia BH1, Table 1", "https://arxiv.org/abs/2209.06833"),
    ],
  },
  {
    id: "gaia-bh3",
    name: "Gaia BH3",
    aliases: ["Gaia DR3 4318465066420528000", "LS II +14 13"],
    host: "milky-way",
    ra: 294.8278502301,
    dec: 14.9309190869,
    epoch: "J2017.5",
    distance: 1000 / 1.6933,
    distanceNote:
      "Combined orbital parallax 1.6933 ± 0.0164 mas; approximately 590.6 ± 5.7 pc. Preliminary Gaia solution.",
    mass: 32.7,
    uncertainty: 0.82,
    activity: "dormant",
    evidence: "astrometry-and-radial-velocities",
    companion: "Metal-poor giant",
    period: 4253.1,
    summary:
      "A massive dormant stellar black hole in a wide, eccentric binary with a metal-poor giant.",
    sources: [
      source(
        "Gaia Collaboration / Panuzzo et al. 2024 · combined solution, Tables 2–3",
        "https://arxiv.org/abs/2404.10486",
      ),
    ],
  },
  {
    id: "gaia-bh2",
    name: "Gaia BH2",
    aliases: ["Gaia DR3 5870569352746779008"],
    host: "milky-way",
    ra: 207.56971624,
    dec: -59.239005,
    epoch: "J2016.0",
    distance: 1160,
    distanceNote:
      "Approximately 1.16 kpc from the joint Gaia astrometric and radial-velocity solution.",
    mass: 8.94,
    uncertainty: 0.34,
    activity: "dormant",
    evidence: "astrometry-and-radial-velocities",
    companion: "Low-mass red giant",
    period: 1276.7,
    summary: "A dormant black hole orbited by a red giant in a wide binary in Centaurus.",
    sources: [source("El-Badry et al. 2023 · Gaia BH2", "https://arxiv.org/abs/2302.07880")],
  },
  {
    id: "v404-cygni",
    name: "V404 Cygni",
    aliases: ["V404 Cyg", "GS 2023+338", "NOVA Cyg 1989"],
    host: "milky-way",
    ra: 306.0159363,
    dec: 33.8672114,
    distance: 2390,
    distanceNote: "Radio parallax: 2.39 ± 0.14 kpc (Miller-Jones et al. 2009).",
    mass: 9,
    uncertainty: null,
    massNote:
      "Representative dynamical mass ≈9 solar masses; the wide triple study adopts this scale.",
    activity: "accreting",
    evidence: "binary-dynamics",
    companion: "Close evolved donor and a distant third star",
    period: 6.4714,
    summary:
      "A transient black-hole X-ray binary belonging to a wide triple system; the display does not simulate its outburst cycle.",
    sources: [
      source(
        "Burdge et al. 2024 · V404 Cygni wide triple",
        "https://doi.org/10.1038/s41586-024-08120-6",
      ),
      source("Miller-Jones et al. 2009 · parallax", "https://arxiv.org/abs/0910.5253"),
      simbad("V404 Cyg"),
    ],
  },
  {
    id: "m31-star",
    name: "M31*",
    aliases: ["Andromeda central black hole", "M31 black hole"],
    host: "andromeda-galaxy",
    ra: 10.6847083,
    dec: 41.26875,
    mass: 100_000_000,
    uncertainty: null,
    massNote:
      "Representative mass of order 100 million solar masses; published dynamical estimates depend on the nuclear stellar-disk model.",
    activity: "quiescent-nucleus",
    evidence: "stellar-dynamics",
    summary: "The supermassive black hole in the stellar nucleus of the Andromeda galaxy.",
    sources: [
      source(
        "NASA/Hubble · Andromeda nucleus and black-hole mass scale",
        "https://science.nasa.gov/asset/hubble/hubble-zooms-in-on-double-nucleus-in-andromeda-galaxy/",
      ),
      simbad("M31*"),
    ],
  },
  {
    id: "m33-x-7",
    name: "M33 X-7",
    aliases: ["Triangulum black hole", "[PMH2004] 47"],
    host: "triangulum-galaxy",
    ra: 23.3922083,
    dec: 30.5364722,
    mass: 15.65,
    uncertainty: 1.45,
    massNote:
      "Orosz et al. 2007 dynamical estimate 15.65 ± 1.45 solar masses. Ramachandran et al. 2022 revise the system to ≈11 solar masses; the retained reference estimate is model-dependent.",
    activity: "accreting",
    evidence: "binary-dynamics",
    companion: "Massive O-type star",
    period: 3.453014,
    summary:
      "An eclipsing black-hole X-ray binary in the disk of Triangulum, distinct from its galaxy's nucleus.",
    sources: [
      source("Orosz et al. 2007 · M33 X-7 dynamical solution", "https://arxiv.org/abs/0710.3165"),
      source(
        "Ramachandran et al. 2022 · revised system properties",
        "https://doi.org/10.1051/0004-6361/202243683",
      ),
      simbad("M33 X-7"),
    ],
  },
  {
    id: "m32-black-hole",
    name: "M32 central black hole",
    aliases: ["M32*", "NGC 221 black hole"],
    host: "mcconnachie-m32",
    ra: 10.6741666667,
    dec: 40.8652777778,
    mass: 2_500_000,
    uncertainty: 500_000,
    activity: "quiescent-nucleus",
    evidence: "stellar-dynamics",
    summary:
      "A central massive black hole inferred from the stellar dynamics of compact elliptical galaxy M32.",
    sources: [
      source(
        "Verolme et al. 2002 · SAURON dynamical models of M32",
        "https://arxiv.org/abs/astro-ph/0201086",
      ),
      simbad("M32"),
    ],
  },
  {
    id: "lmc-x-1",
    name: "LMC X-1",
    aliases: ["Large Magellanic Cloud X-1"],
    host: "large-magellanic-cloud",
    ra: 84.9117851,
    dec: -69.7432032,
    mass: 10.91,
    uncertainty: 1.41,
    activity: "accreting",
    evidence: "binary-dynamics",
    companion: "O-type giant",
    period: 3.90917,
    summary:
      "An accreting stellar black hole with a massive companion in the Large Magellanic Cloud.",
    sources: [
      source("Orosz et al. 2009 · LMC X-1 dynamical model", "https://arxiv.org/abs/0810.3447"),
      simbad("LMC X-1"),
    ],
  },
  {
    id: "lmc-x-3",
    name: "LMC X-3",
    aliases: ["Large Magellanic Cloud X-3"],
    host: "large-magellanic-cloud",
    ra: 84.7354167,
    dec: -64.08425,
    mass: 6.98,
    uncertainty: 0.56,
    activity: "accreting",
    evidence: "binary-dynamics",
    companion: "B-type star",
    period: 1.7048089,
    summary: "A well-studied accreting black-hole binary in the Large Magellanic Cloud.",
    sources: [
      source("Orosz et al. 2014 · LMC X-3 dynamical mass", "https://arxiv.org/abs/1402.0085"),
      simbad("LMC X-3"),
    ],
  },
  {
    id: "m87-star",
    name: "M87*",
    aliases: ["M87 black hole", "NGC 4486 black hole", "Virgo A black hole"],
    host: "vcc-1316",
    ra: 187.7059308,
    dec: 12.3911233,
    mass: 6_500_000_000,
    uncertainty: 700_000_000,
    massNote:
      "EHT 2019 reference mass: 6.5 billion solar masses, ±0.7 billion systematic uncertainty (±0.2 billion statistical).",
    activity: "accreting",
    evidence: "horizon-imaging",
    summary:
      "The supermassive black hole in M87, whose horizon-scale emission was imaged by the Event Horizon Telescope.",
    sources: [
      source(
        "EHT Collaboration 2019 · shadow and mass, Paper VI",
        "https://arxiv.org/abs/1906.11243",
      ),
      simbad("M87*"),
    ],
  },
  {
    id: "m81-star",
    name: "M81*",
    aliases: ["M81 central black hole", "NGC 3031 black hole", "Bode's Galaxy black hole"],
    host: "m81-pilot",
    ra: 148.8882193985,
    dec: 69.0652951404,
    mass: 47_800_000,
    uncertainty: null,
    massNote:
      "Nguyen et al. 2026 JWST/NIRSpec stellar-dynamical reference: 47.8 (+0.7/−1.0) million solar masses. Statistical model uncertainty; the reference distance is 3.63 Mpc. The atlas retains its existing host distance.",
    activity: "quiescent-nucleus",
    evidence: "stellar-dynamics",
    summary:
      "The low-luminosity active nucleus of M81, with a stellar-dynamical black-hole mass measured using JWST/NIRSpec. No bright thin disk is asserted.",
    sources: [
      source(
        "Nguyen et al. 2026 · JWST/NIRSpec dynamical mass",
        "https://arxiv.org/abs/2601.17439",
      ),
      source(
        "2018 · absence of a thin disk in M81*",
        "https://academic.oup.com/mnras/article/476/4/5698/4931760",
      ),
      simbad("M81"),
    ],
  },
  {
    id: "centaurus-a-black-hole",
    name: "Centaurus A central black hole",
    aliases: ["Cen A*", "NGC 5128 black hole", "Centaurus A*"],
    host: "centaurus-a-pilot",
    ra: 201.3650633768,
    dec: -43.0191125081,
    mass: 55_000_000,
    uncertainty: 30_000_000,
    massNote:
      "Cappellari et al. 2009 stellar-dynamical reference: (5.5 ± 3.0) × 10^7 solar masses. This uncertainty is 3σ, not 1σ, and includes the dynamical model assumptions; the atlas retains its host catalogue distance.",
    activity: "accreting",
    evidence: "stellar-dynamics",
    summary:
      "The central engine of the nearby radio galaxy Centaurus A, measured through nuclear stellar dynamics. Its large-scale jets are not reconstructed.",
    sources: [
      source(
        "Cappellari et al. 2009 · SINFONI stellar-dynamical mass",
        "https://arxiv.org/abs/0812.1000",
      ),
      simbad("Centaurus A"),
    ],
  },
  {
    id: "ngc-4945-black-hole",
    name: "NGC 4945 central black hole",
    aliases: ["NGC 4945*", "NGC4945 black hole"],
    host: "ungc-ngc4945",
    ra: 196.3645,
    dec: -49.4682222222,
    mass: 1_400_000,
    uncertainty: null,
    massNote:
      "Representative ≈1.4 million solar masses from the H2O-maser disk model of Greenhill et al. 1997, calibrated at 3.7 Mpc. The data are less constraining than NGC 4258; no symmetric uncertainty is asserted. The atlas adopts its existing 3.8 Mpc host distance.",
    activity: "accreting",
    evidence: "maser-dynamics",
    summary:
      "An obscured nearby active nucleus with a compact mass inferred from water-maser kinematics. The optical appearance of its obscuring material is not reconstructed.",
    sources: [
      source(
        "Greenhill et al. 1997 · NGC 4945 maser disk",
        "https://arxiv.org/abs/astro-ph/9702220",
      ),
      source(
        "McCarthy et al. 2018 · J2000 dynamical centre",
        "https://doi.org/10.1093/mnras/sty2192",
      ),
    ],
  },
  {
    id: "ngc-4258-black-hole",
    name: "NGC 4258 central black hole",
    aliases: ["M106*", "M 106 black hole", "NGC 4258*", "Messier 106 black hole"],
    host: "m106-pilot",
    ra: 184.7400833333,
    dec: 47.3037194444,
    mass: 40_000_000,
    uncertainty: null,
    massNote:
      "Representative ≈40 million solar masses from water-maser dynamics (Reid et al. 2019). The maser reference distance is 7.576 Mpc; the atlas retains its existing UNGC host distance of 7.83 Mpc. No independent distance or exact line-of-sight depth is claimed.",
    activity: "accreting",
    evidence: "maser-dynamics",
    summary:
      "The central black hole of M106, whose orbiting water masers provide a geometric extragalactic distance anchor. Maser clouds and anomalous arms are not animated.",
    sources: [
      source("Reid, Pesce & Riess 2019 · NGC 4258 maser model", "https://arxiv.org/abs/1908.05625"),
      simbad("NGC 4258"),
    ],
  },
];

function materialize(entry: Entry): BlackHoleObject {
  const host = LOCAL_GROUP_OBJECTS_BY_ID.get(entry.host);
  const catalogueHost = LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get(entry.host);
  const clusterHost = CLUSTER_SCALE_GALAXIES_BY_ID.get(entry.host);
  const volumeHost = LOCAL_VOLUME_GALAXIES_BY_ID.get(entry.host);
  const hostName =
    entry.host === "vcc-1316"
      ? "M87"
      : (host?.name ?? catalogueHost?.name ?? volumeHost?.name ?? entry.host);
  const distanceParsecs =
    entry.distance ??
    host?.distanceParsecs ??
    catalogueHost?.radialCoordinate.distanceParsecs ??
    clusterHost?.distanceParsecs ??
    volumeHost?.distanceParsecs;
  if (distanceParsecs == null) throw new Error(`Missing black-hole host distance: ${entry.id}`);
  const blackHole: BlackHoleMetadata = {
    candidate: entry.candidate,
    hostGalaxyId: entry.host,
    hostGalaxyName: hostName,
    massClass: entry.mass >= 1_000_000 ? "supermassive" : "stellar-mass",
    evidence: entry.evidence,
    activity: entry.activity,
    massUncertaintySolar: entry.uncertainty,
    massNote: entry.massNote ?? "Published dynamical mass; quoted uncertainty is 1σ.",
    distanceBasis: entry.distance == null ? "adopted-host-distance" : "individual-distance",
    distanceNote:
      entry.distanceNote ??
      `Adopted ${hostName} catalogue distance. The individual line-of-sight depth is unresolved.`,
    positionEpoch: entry.epoch ?? "J2000",
    positionNote:
      "Published ICRS system/nuclear direction held at its reference epoch; binary displacement and proper motion are not propagated.",
    companion: entry.companion ?? null,
    orbitalPeriodDays: entry.period ?? null,
    referenceInclinationDegrees: 85,
  };
  const appearance =
    entry.activity === "accreting"
      ? "A physical-scale Schwarzschild thin-disk illustration with warm false colours; not a measured disk, optical photograph, Kerr model or reconstruction of the companion surface, jet or outburst. The 85-degree reference disk orientation is assumed."
      : "A physical-scale dark Schwarzschild lens, with no luminous accretion disk asserted. Companion membership and geometry are supplied separately by system catalogues; nuclear stellar populations are not reconstructed.";
  return {
    id: entry.id,
    name: entry.name,
    aliases: entry.aliases,
    landmarkType: "black-hole",
    raDegrees: entry.ra,
    decDegrees: entry.dec,
    distanceParsecs,
    arrivalDistanceParsecs: 0,
    physicalRadiusKm: schwarzschildRadiusKm(entry.mass),
    massSolar: entry.mass,
    color: entry.activity === "accreting" ? "#ffb26b" : "#9ebbd5",
    summary: entry.summary,
    representation: `Symbolic catalogue marker at long range. ${appearance} Background lensing uses screen-space reprojection with an approximate sky fallback.`,
    status: entry.candidate ? "Derived" : "Observed",
    blackHole,
    sources: [
      ...entry.sources,
      ...(entry.distance == null
        ? (host?.sources ??
          clusterHost?.sources ??
          volumeHost?.sources ?? [
            source("McConnachie 2012 · host distance", "https://doi.org/10.1088/0004-6256/144/1/4"),
          ])
        : []),
    ],
  };
}

const sgrA = GALACTIC_LANDMARKS.find(({ id }) => id === "sagittarius-a-star")!;
const curatedBlackHoles: readonly BlackHoleObject[] = [
  {
    ...sgrA,
    landmarkType: "black-hole",
    massSolar: sgrA.massSolar!,
    physicalRadiusKm: sgrA.physicalRadiusKm!,
    blackHole: {
      hostGalaxyId: "milky-way",
      hostGalaxyName: "Milky Way",
      massClass: "supermassive",
      evidence: "stellar-dynamics",
      activity: "accreting",
      massUncertaintySolar: null,
      massNote: "Existing atlas reference mass: 4.3 million solar masses.",
      distanceBasis: "individual-distance",
      distanceNote: "Measured Galactic-centre distance, shared with the S-star catalogue.",
      positionEpoch: "J2000",
      positionNote: "Galactic-centre reference direction.",
      companion: null,
      orbitalPeriodDays: null,
      referenceInclinationDegrees: 85,
    },
  },
  ...entries.map(materialize),
  ...gaiaBinaries.map((r) =>
    materialize({
      id: r.id,
      name: r.name + (r.confidence === "candidate" ? " (candidate)" : ""),
      aliases: [r.name, ...r.aliases],
      candidate: r.confidence === "candidate",
      host: "milky-way",
      ra: r.raDegrees!,
      dec: r.decDegrees!,
      epoch: "J2017.5",
      distance: r.distanceParsecs!,
      distanceNote: r.distanceBasis,
      mass: r.compactMassSolar!,
      uncertainty: r.confidence === "secure" ? 0.26 : null,
      massNote: r.evidence.massNote,
      activity: "dormant",
      evidence: "binary-dynamics",
      companion: r.spectralType ?? "Visible stellar companion",
      period: r.periodDays!,
      summary:
        r.confidence === "candidate"
          ? "High-confidence dormant black hole candidate. The dark lens illustrates the black hole interpretation of the visible star’s motion."
          : "A nearby dormant black hole traced by the orbit and 21.7-minute rotation clock of a magnetic white dwarf (preprint).",
      sources: [gaiaSources.find((s) => s.id === r.sourceId)!],
    }),
  ),
];
export const BLACK_HOLE_CATALOG: readonly BlackHoleObject[] = [
  ...curatedBlackHoles,
  ...getImportedBlackHoles(curatedBlackHoles),
  ...getPairedBlackHoles(),
];
export const BLACK_HOLES_BY_ID = new Map(BLACK_HOLE_CATALOG.map((object) => [object.id, object]));
export const ATLAS_LANDMARKS: readonly GalacticLandmark[] = [
  ...GALACTIC_LANDMARKS.map((object) => BLACK_HOLES_BY_ID.get(object.id) ?? object),
  ...BLACK_HOLE_CATALOG.filter(({ id }) => id !== "sagittarius-a-star"),
  ...OBSERVED_PAIR_LANDMARKS,
];
export const ATLAS_LANDMARKS_BY_ID = new Map(ATLAS_LANDMARKS.map((object) => [object.id, object]));
export const getBlackHolesForGalaxy = (hostGalaxyId: string) =>
  BLACK_HOLE_CATALOG.filter((object) => object.blackHole.hostGalaxyId === hostGalaxyId);
/** Reveal the contents of the selected resolved galaxy before choosing a black hole. */
export function isBlackHoleMarkerVisible(
  object: GalacticLandmark,
  state: {
    level: AtlasLevel;
    galaxyId: string;
    systemId: string;
    selectedId: string;
    hostDiameterPixels: number;
    catalogueVisible?: boolean;
  },
) {
  const host = object.blackHole?.hostGalaxyId;
  if (!host) return false;
  return (
    object.id === state.selectedId ||
    (["body", "planetary", "solar"].includes(state.level) &&
      state.systemId === getBlackHoleSystemId(object.id)) ||
    (state.galaxyId === host &&
      (state.level === "galactic" || (host === "milky-way" && state.level === "stellar"))) ||
    (state.selectedId === host &&
      state.hostDiameterPixels >= 24 &&
      ["local-group", "local-volume"].includes(state.level) &&
      (object.blackHole?.massClass === "supermassive" || state.catalogueVisible === true))
  );
}
export const getBlackHoleSystemId = (id: string) =>
  BLACK_HOLE_PAIR_BY_OBJECT_ID.get(id)?.id ?? `${id}-system`;
export const getBlackHoleForSystem = (systemId: string) =>
  BLACK_HOLE_CATALOG.find((object) => getBlackHoleSystemId(object.id) === systemId);

/** Published limits describe a non-detection, never an invented navigable object. */
export const M33_NUCLEAR_BLACK_HOLE_NOTE =
  "No central supermassive black hole is established in M33. Published stellar-dynamical upper limits are approximately 1,500–3,000 solar masses; M33 X-7 is a separate disk binary.";
export const M33_NUCLEAR_LIMIT_SOURCE = source(
  "Gebhardt et al. 2001 · nuclear upper limit",
  "https://arxiv.org/abs/astro-ph/0107135",
);

/** Enter a local frame inside 1 pc; retain it to 1.5 pc to avoid boundary flicker. */
export function isWithinBlackHoleFrame(distance: number, current: boolean) {
  return distance < PARSEC_DISPLAY_UNITS * (current ? 1.5 : 1);
}

export function formatBlackHoleMass(mass: number) {
  if (mass >= 1e9)
    return `${(mass / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 })} billion Suns`;
  if (mass >= 1e6)
    return `${(mass / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 })} million Suns`;
  return `${mass.toLocaleString("en-US", { maximumFractionDigits: 2 })} Suns`;
}
