import type {
  CelestialSystemTopology,
  SystemOrbitRelation,
  SystemTopologyValue,
} from "../celestial/celestialSystemTopology";
import {
  GALACTIC_CENTRE_RA_DEGREES,
  GALACTIC_CENTRE_DEC_DEGREES,
  GALACTIC_CENTRE_DISTANCE_PARSECS,
} from "../cosmos/galacticReference";
import type { StellarObject } from "../stellar/stellarCatalog";
import type { CataloguedTopologyOffset } from "../stellar/cataloguedTopologyMotion";
import type {
  CataloguedStellarSystem,
  MaterializedCataloguedStellarSystem,
  CataloguedStellarStructure,
} from "../stellar/cataloguedStellarSystemTypes";
import {
  GALACTIC_CENTRE_CATALOG,
  GALACTIC_CENTRE_SYSTEM_ID,
  getSelectedGalacticCentreOrbit,
  getGalacticCentrePotential,
  getGalacticCentreOrbitAdmissionIssues,
  type GalacticCentreStarRecord,
} from "./galacticCentreCatalog";
import {
  createGalacticCentreOrbitProvider,
  galacticCentreJulianYearToTimeMs,
} from "./galacticCentreOrbits";
import { getGalacticCentreAppearance } from "./galacticCentreAppearance";

export { GALACTIC_CENTRE_SYSTEM_ID } from "./galacticCentreCatalog";
const ROOT_NODE_ID = "sgr-a-root";
const source = GALACTIC_CENTRE_CATALOG.sources[0];
const representation = `Keplerian approximation of published classical or relativistic osculating elements; no GR precession, lensing or light-time correction. Source decimal years are interpreted as Julian years; their time scale is unspecified. Angular dimensions use each solution's own distance calibration. Published periods are retained when supplied, otherwise derived from that fit's mass and distance; the shared atlas Sgr A* anchor remains at ${GALACTIC_CENTRE_DISTANCE_PARSECS} pc. Individual atmosphere fits take precedence over illustrative population/K-flux models. Optical marker brightness uses a compressed 550 nm blackbody flux cue relative to S2, not observed Gaia G or K brightness. Both display modes share the same stellar parameters and surface asset.`;

function admissionIssues(record: GalacticCentreStarRecord) {
  const solution = getSelectedGalacticCentreOrbit(record);
  const potential = solution && getGalacticCentrePotential(solution);
  return solution && potential
    ? getGalacticCentreOrbitAdmissionIssues(solution, potential)
    : ["missing-orbit-or-potential"];
}

const descriptor: CataloguedStellarSystem = {
  id: GALACTIC_CENTRE_SYSTEM_ID,
  name: "Sagittarius A* · S-star system",
  aliases: [
    "Sgr A*",
    "Galactic centre S-stars",
    ...GALACTIC_CENTRE_CATALOG.stars.flatMap(({ name, aliases }) => [name, ...aliases]),
  ],
  sourceLabel: GALACTIC_CENTRE_CATALOG.sources.map(({ label }) => label).join("; "),
  sourceUrl: source.url,
  summary: `${GALACTIC_CENTRE_CATALOG.stars.length} catalogued stellar objects around the Milky Way's central black hole; ${GALACTIC_CENTRE_CATALOG.stars.filter((star) => !admissionIssues(star).length).length} have supported spatial orbits. Other records remain inspectable without an invented position. Partial catalogue membership.`,
  cataloguedStarCount: GALACTIC_CENTRE_CATALOG.stars.length,
  cataloguedPlanetCount: 0,
  topologySource: "gravity",
  representation,
};

const catalogueOnlyMembers: readonly CataloguedStellarStructure[] = GALACTIC_CENTRE_CATALOG.stars
  .filter((star) => admissionIssues(star).length)
  .map((record) => {
    const solution = getSelectedGalacticCentreOrbit(record)!;
    const selectedSource = GALACTIC_CENTRE_CATALOG.sources.find((s) => s.id === solution.sourceId)!;
    return {
      descriptor: {
        ...descriptor,
        id: record.objectId,
        name: record.name,
        aliases: record.aliases,
        cataloguedStarCount: 1,
        sourceLabel: selectedSource.label,
        sourceUrl: selectedSource.url,
        summary: `${record.name} is a published Galactic-centre catalogue entry. ${solution.eccentricity && solution.eccentricity.value >= 1 ? "Its selected fit is formally hyperbolic (e ≥ 1). " : ""}The bound elliptic motion provider cannot reconstruct this solution; no scene position or closed orbit is fabricated.`,
        capabilities: {
          spatialNavigation: false,
          topology: "partial",
          reasons: ["no-valid-elliptic-orbit"],
        },
      },
      components: [{ id: record.objectId, name: record.name, label: record.name, kind: "body" }],
      relations: [],
      facts: [
        {
          label: "Published semi-major axis",
          value: `${solution.semimajorAxisArcsec?.value} ± ${solution.semimajorAxisArcsec?.uncertainty} arcsec`,
        },
        {
          label: "Published eccentricity",
          value: `${solution.eccentricity?.value} ± ${solution.eccentricity?.uncertainty}`,
        },
        {
          label: "Source record",
          value: `${selectedSource.label} · ${solution.semimajorAxisArcsec?.sourceRow}`,
        },
      ],
    };
  });

export function getGalacticCentreCatalogueOnlyStructure(id: string) {
  return catalogueOnlyMembers.find(({ descriptor }) => descriptor.id === id);
}

const searchText = [descriptor.name, ...descriptor.aliases].join("\n").toLowerCase();
export function searchGalacticCentreSystems(
  query: string,
  limit = 40,
): readonly CataloguedStellarSystem[] {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < 2 || limit <= 0) return [];
  return [
    ...catalogueOnlyMembers
      .map((member) => member.descriptor)
      .filter((entry) =>
        [entry.name, ...entry.aliases].join("\n").toLowerCase().includes(normalized),
      ),
    ...(searchText.includes(normalized) ? [descriptor] : []),
  ].slice(0, limit);
}

export function getGalacticCentreSystemForObject(
  objectId: string,
): CataloguedStellarSystem | undefined {
  return objectId === descriptor.id ||
    objectId === "sagittarius-a-star" ||
    GALACTIC_CENTRE_CATALOG.stars.some((star) => star.objectId === objectId)
    ? descriptor
    : undefined;
}

function createStar(record: GalacticCentreStarRecord): StellarObject {
  const appearance = getGalacticCentreAppearance(
    record,
    GALACTIC_CENTRE_CATALOG.stars.find((star) => star.objectId === "gc-s2")!,
  );
  const solution = getSelectedGalacticCentreOrbit(record)!;
  const selectedSource = GALACTIC_CENTRE_CATALOG.sources.find(
    ({ id }) => id === solution.sourceId,
  )!;
  return {
    id: record.objectId,
    name: record.name,
    aliases: record.aliases,
    sourceId: `GalacticCentre:${record.objectId}`,
    designation: `Galactic centre ${record.name}`,
    // Static catalogue coordinates identify the system anchor, not the moving star.
    raDegrees: GALACTIC_CENTRE_RA_DEGREES,
    decDegrees: GALACTIC_CENTRE_DEC_DEGREES,
    distanceParsecs: GALACTIC_CENTRE_DISTANCE_PARSECS,
    catalogLabel: selectedSource.label,
    catalogUrl: selectedSource.url,
    astrometryBasis:
      "Shared Sgr A* atlas anchor; the moving 3D offset is reconstructed from the selected published orbit solution. Static RA/Dec are anchor coordinates, not a star measurement.",
    astrometryKind: "system-anchor",
    photometryEvidence: record.publishedPhotometry,
    photometryBasis: `${record.publishedPhotometry?.map((p) => `${p.band} = ${p.apparentMagnitude} mag (${p.sourceRow})`).join("; ") ?? "Photometry unknown in the admitted orbital table"}. No Gaia G or BP−RP is invented. ${appearance.description}`,
    radiusBasis: appearance.description,
    displayRepresentation: representation,
    stellarAppearance: appearance,
    magnitudeLabel: record.photometry?.band ?? "Optical photometry unavailable",
    colorIndexLabel: "Colour index unavailable",
    ...(record.photometry ? { photometry: record.photometry } : {}),
    ...(record.radiusSolar !== null ? { radiusSolar: record.radiusSolar } : {}),
    ...(record.temperatureKelvin !== null ? { temperatureKelvin: record.temperatureKelvin } : {}),
    ...(appearance.published
      ? {
          radiusSolar: appearance.published.radiusSolar.value,
          temperatureKelvin: appearance.published.temperatureKelvin.value,
        }
      : {}),
    summary: `${record.name} is a catalogued star orbiting Sagittarius A*. Position follows a Keplerian approximation of ${selectedSource.label}.`,
  };
}

let cached: MaterializedCataloguedStellarSystem | undefined;
export function materializeGalacticCentreSystem(
  systemId: string,
): MaterializedCataloguedStellarSystem | undefined {
  if (systemId !== descriptor.id) return undefined;
  if (cached) return cached;
  const providers = new Map<string, ReturnType<typeof createGalacticCentreOrbitProvider>>();
  const orbitPaths = new Map<string, readonly CataloguedTopologyOffset[]>();
  const orbits: SystemOrbitRelation[] = GALACTIC_CENTRE_CATALOG.stars.map((record) => {
    const solution = getSelectedGalacticCentreOrbit(record);
    const potential = solution && getGalacticCentrePotential(solution);
    const admitted =
      solution &&
      potential &&
      getGalacticCentreOrbitAdmissionIssues(solution, potential).length === 0;
    const relation = {
      id: `orbit-${record.objectId}`,
      orbiterId: record.objectId,
      centreId: ROOT_NODE_ID,
      binding: admitted ? ("bound" as const) : ("unknown" as const),
      basis: "real" as const,
      sourceId: solution?.id,
    };
    if (!admitted) return { ...relation, geometry: { kind: "unknown" } };
    const provider = createGalacticCentreOrbitProvider(solution, potential);
    providers.set(record.objectId, provider);
    orbitPaths.set(relation.id, provider.samplePath());
    const value = (
      number: number,
      basis: "real" | "modelled" = "real",
    ): SystemTopologyValue<number> => ({ value: number, basis, sourceId: solution.id });
    return {
      ...relation,
      geometry: {
        kind: "keplerian",
        referenceFrame: "observer-sky",
        semimajorAxisAu: value(provider.semimajorAxisAu, "modelled"),
        orbitalPeriodDays: value(
          provider.orbitalPeriodDays,
          solution.publishedPeriodYears ? "real" : "modelled",
        ),
        eccentricity: value(solution.eccentricity!.value),
        inclinationDegrees: value(solution.inclinationDegrees!.value),
        longitudeAscendingNodeDegrees: value(solution.ascendingNodeDegrees!.value),
        argumentPeriapsisDegrees: value(solution.argumentPericentreDegrees!.value),
        meanAnomalyAtEpochDegrees: value(0, "modelled"),
        epochJulianDate: value(
          galacticCentreJulianYearToTimeMs(solution.pericentreJulianYear!.value) / 86_400_000 +
            2_440_587.5,
          "modelled",
        ),
      },
    };
  });
  const topology: CelestialSystemTopology = {
    schemaVersion: 1,
    id: descriptor.id,
    name: descriptor.name,
    rootNodeId: ROOT_NODE_ID,
    spatialAnchor: {
      address: { systemId: descriptor.id, nodeId: ROOT_NODE_ID },
      basis: "real",
      sourceId: "atlas:sagittarius-a-star",
    },
    completeness: "partial",
    nodes: [
      {
        id: ROOT_NODE_ID,
        kind: "body",
        bodyKind: "black-hole",
        objectId: "sagittarius-a-star",
        name: "Sagittarius A*",
      },
      ...GALACTIC_CENTRE_CATALOG.stars.map((record) => ({
        id: record.objectId,
        kind: "body" as const,
        bodyKind: "star" as const,
        objectId: record.objectId,
        name: record.name,
      })),
    ],
    orbits,
  };
  cached = {
    descriptor,
    topology,
    // An inadmissible orbit is membership-only, never a fabricated point at the black hole.
    stars: GALACTIC_CENTRE_CATALOG.stars
      .filter((record) => providers.has(record.objectId))
      .map(createStar),
    planets: [],
    anchorPosition: {
      raDegrees: GALACTIC_CENTRE_RA_DEGREES,
      decDegrees: GALACTIC_CENTRE_DEC_DEGREES,
      distanceParsecs: GALACTIC_CENTRE_DISTANCE_PARSECS,
    },
    preservePhysicalLayout: true,
    catalogueOnlyMembers,
    orbitPaths,
    evaluateOffsets(_topology, timeMs) {
      const offsets = new Map<string, CataloguedTopologyOffset>([
        [ROOT_NODE_ID, { xAu: 0, yAu: 0, zAu: 0 }],
      ]);
      for (const [objectId, provider] of providers)
        offsets.set(objectId, provider.evaluate(timeMs));
      return offsets;
    },
  };
  return cached;
}
