import { GAIA14_ID, GAIA14_SOURCE } from "./gaia14";
import type { CelestialSystemTopology } from "../celestial/celestialSystemTopology";
import type { SystemBodyKind } from "../celestial/celestialSystemTopology";
import { getCataloguedStellarAppearance } from "./cataloguedStellarAppearance";
import { STELLAR_OBJECTS_BY_ID, type StellarObject } from "./stellarCatalog";
import { fetchGaiaSource, type GaiaApiSource } from "./gaiaApi";
import { GAIA_DR4_TABLE_URLS } from "./gaiaDr4Catalog";
import {
  ADMITTED_EXOPLANETS_BY_SYSTEM_ID,
  getAdmittedExoplanetSystemTopology,
  type AdmittedExoplanetCatalogRecord,
} from "./admittedExoplanetCatalog";
import {
  EXOPLANET_HOSTS_BY_SYSTEM_ID,
  type ExoplanetHostCatalogRecord,
} from "./exoplanetHostCatalog";
import { EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT } from "./exoplanetMultipleTopologyCatalog";
import type { KnownStellarSystem } from "./stellarSystemCatalog";
import { KNOWN_STELLAR_SYSTEMS_BY_ID } from "./stellarSystemCatalog";
import {
  getCurrentSystemAnchorObjectId,
  getCurrentSystemStars,
} from "../celestial/currentCelestialSystemSelectors";

export { evaluateCataloguedTopologyOffsets } from "./cataloguedTopologyMotion";

export interface CataloguedExoplanetSystem extends KnownStellarSystem {
  cataloguedStarCount: number;
  cataloguedPlanetCount: number;
  topologySource: "host-catalogue" | "msc" | "wds";
}

export interface MaterializedCataloguedExoplanetSystem {
  descriptor: CataloguedExoplanetSystem;
  topology: CelestialSystemTopology;
  stars: readonly StellarObject[];
  planets: readonly AdmittedExoplanetCatalogRecord[];
  anchorPosition: {
    raDegrees: number;
    decDegrees: number;
    distanceParsecs: number;
  };
}

const descriptors = [...ADMITTED_EXOPLANETS_BY_SYSTEM_ID].flatMap(([systemId, planets]) => {
  const topology = getAdmittedExoplanetSystemTopology(systemId);
  const hosts = EXOPLANET_HOSTS_BY_SYSTEM_ID.get(systemId);
  if (!topology || !hosts?.length) return [];
  return [createDescriptor(topology, hosts, planets)];
});

export const CATALOGUED_EXOPLANET_SYSTEMS: readonly CataloguedExoplanetSystem[] = descriptors;
export const CATALOGUED_EXOPLANET_SYSTEMS_BY_ID = new Map(
  descriptors.map((system) => [system.id, system]),
);

const searchTextBySystemId = new Map(
  descriptors.map((system) => {
    const hosts = EXOPLANET_HOSTS_BY_SYSTEM_ID.get(system.id) ?? [];
    const planets = ADMITTED_EXOPLANETS_BY_SYSTEM_ID.get(system.id) ?? [];
    return [
      system.id,
      [
        system.name,
        ...system.aliases,
        ...hosts.flatMap((host) => [host.name, ...host.aliases, ...host.planetNames]),
        ...planets.flatMap((planet) => [planet.name, ...planet.aliases]),
      ]
        .join("\n")
        .toLocaleLowerCase(),
    ] as const;
  }),
);

export function searchCataloguedExoplanetSystems(query: string, limit = 40) {
  const normalized = query.trim().toLocaleLowerCase();
  if (normalized.length < 2 || limit <= 0) return [];
  return descriptors
    .filter((system) => searchTextBySystemId.get(system.id)?.includes(normalized))
    .sort(
      (left, right) =>
        searchRank(left, normalized) - searchRank(right, normalized) ||
        left.name.localeCompare(right.name),
    )
    .slice(0, limit);
}

export function materializeCataloguedExoplanetSystem(
  systemId: string,
): MaterializedCataloguedExoplanetSystem | undefined {
  const descriptor = CATALOGUED_EXOPLANET_SYSTEMS_BY_ID.get(systemId);
  const topology = getAdmittedExoplanetSystemTopology(systemId);
  const planets = ADMITTED_EXOPLANETS_BY_SYSTEM_ID.get(systemId);
  const hosts = EXOPLANET_HOSTS_BY_SYSTEM_ID.get(systemId);
  if (!descriptor || !topology || !planets || !hosts?.length) return undefined;

  const anchor = selectAnchorHost(hosts);
  const distanceParsecs = anchor.astrometry.distanceParsecs;
  if (distanceParsecs === null || distanceParsecs <= 0) return undefined;
  const directStars = topology.nodes.flatMap((node) => {
    if (
      node.kind !== "body" ||
      node.objectId === null ||
      !["star", "brown-dwarf", "white-dwarf", "neutron-star"].includes(node.bodyKind)
    ) {
      return [];
    }
    return [
      STELLAR_OBJECTS_BY_ID.get(node.objectId) ??
        createStellarComponent(
          node.id,
          node.objectId,
          node.name,
          node.bodyKind,
          hosts,
          anchor,
          distanceParsecs,
          descriptor,
        ),
    ];
  });
  // Referenced curated subsystems keep their approved components and original spatial anchor.
  const stars = [
    ...new Map(
      [...getCurrentSystemStars(systemId), ...directStars].map((star) => [star.id, star]),
    ).values(),
  ];
  const curatedAnchorId = getCurrentSystemAnchorObjectId(systemId);
  const curatedAnchor = curatedAnchorId ? STELLAR_OBJECTS_BY_ID.get(curatedAnchorId) : undefined;
  const curatedParallaxMas = curatedAnchor?.parallaxMas ?? 0;

  return {
    descriptor,
    topology,
    stars,
    planets,
    anchorPosition:
      curatedAnchor && curatedParallaxMas > 0
        ? {
            raDegrees: curatedAnchor.raDegrees,
            decDegrees: curatedAnchor.decDegrees,
            distanceParsecs: 1000 / curatedParallaxMas,
          }
        : {
            raDegrees: anchor.astrometry.raDegrees,
            decDegrees: anchor.astrometry.decDegrees,
            distanceParsecs,
          },
  };
}

export function getCataloguedExoplanetOrbitGeometry(
  materialized: Pick<MaterializedCataloguedExoplanetSystem, "topology">,
  planetId: string,
) {
  const nodeId = materialized.topology.nodes.find(
    (node) => node.kind === "body" && node.objectId === planetId,
  )?.id;
  const geometry = materialized.topology.orbits.find(
    ({ orbiterId }) => orbiterId === nodeId,
  )?.geometry;
  return geometry?.kind === "keplerian" ? geometry : undefined;
}

/**
 * Looks up Gaia photometry when a topology component has a Gaia source ID.
 * MSC spectral classes and masses remain the deterministic offline fallback.
 */
export async function materializeCataloguedExoplanetSystemWithPhotometry(
  systemId: string,
  sourceFetcher: (sourceId: string) => Promise<GaiaApiSource | null> = fetchGaiaSource,
) {
  const materialized = materializeCataloguedExoplanetSystem(systemId);
  if (!materialized) return undefined;
  const stars = await Promise.all(
    materialized.stars.map(async (star) => {
      if (STELLAR_OBJECTS_BY_ID.has(star.id)) return star;
      if (!/^\d{10,22}$/.test(star.sourceId)) return star;
      try {
        const source = await sourceFetcher(star.sourceId);
        if (!source) return star;
        if (source.dr4DataProduct) {
          if (source.apparentMagnitudeG === null) return star;
          return Object.freeze({
            ...star,
            photometryEvidence: [
              ...(star.photometryEvidence ?? []),
              {
                band: "Gaia DR4 G",
                apparentMagnitude: source.apparentMagnitudeG,
                sourceUrl: GAIA_DR4_TABLE_URLS[source.dr4DataProduct],
              },
            ],
          });
        }
        if (
          source.apparentMagnitudeG === null &&
          source.bpRp === null &&
          source.temperatureKelvin === null
        ) {
          return star;
        }
        const enriched: StellarObject = {
          ...star,
          apparentMagnitudeG: source.apparentMagnitudeG ?? star.apparentMagnitudeG,
          bpRp: source.bpRp ?? star.bpRp,
          temperatureKelvin: source.temperatureKelvin ?? star.temperatureKelvin,
          radiusBasis:
            source.apparentMagnitudeG !== null && source.temperatureKelvin !== null
              ? "Derived from Gaia DR3 G-band photometry and effective temperature."
              : star.radiusBasis,
          photometryBasis: "Available Gaia DR3 source photometry resolved on demand.",
          magnitudeLabel: source.apparentMagnitudeG !== null ? "Gaia G" : star.magnitudeLabel,
          colorIndexLabel: source.bpRp !== null ? "Gaia BP−RP" : star.colorIndexLabel,
        };
        if (source.apparentMagnitudeG !== null && source.temperatureKelvin !== null) {
          delete enriched.radiusSolar;
        }
        return Object.freeze(enriched);
      } catch {
        return star;
      }
    }),
  );
  return { ...materialized, stars };
}

function createDescriptor(
  topology: CelestialSystemTopology,
  hosts: readonly ExoplanetHostCatalogRecord[],
  planets: readonly AdmittedExoplanetCatalogRecord[],
): CataloguedExoplanetSystem {
  const rootName = topology.nodes.find(({ id }) => id === topology.rootNodeId)?.name;
  const name =
    KNOWN_STELLAR_SYSTEMS_BY_ID.get(topology.id)?.name ??
    rootName?.replace(/\s+(?:system\s+)?barycentre$/i, "") ??
    topology.name.replace(/\s+system$/i, "");
  const multiple = hosts.find(
    ({ multipleTopology }) => multipleTopology !== null,
  )?.multipleTopology;
  const topologySource = multiple?.topologySource ?? "host-catalogue";
  const sourceUrl =
    topology.id === GAIA14_ID
      ? GAIA14_SOURCE
      : topologySource === "msc"
        ? EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.msc.sourceUrl
        : topologySource === "wds"
          ? EXOPLANET_MULTIPLE_TOPOLOGY_SNAPSHOT.sources.wds.sourceUrl
          : planets[0].sourceUrl;
  const cataloguedStarCount = KNOWN_STELLAR_SYSTEMS_BY_ID.has(topology.id)
    ? getCurrentSystemStars(topology.id).length
    : topology.nodes.filter(
        (node) =>
          node.kind === "body" &&
          ["star", "brown-dwarf", "white-dwarf", "neutron-star"].includes(node.bodyKind),
      ).length;
  return Object.freeze({
    id: topology.id,
    name,
    aliases: [
      ...new Set([
        ...hosts.flatMap((host) => [host.name, ...host.aliases]),
        ...topology.nodes.flatMap((node) =>
          node.kind === "body" &&
          ["star", "brown-dwarf", "white-dwarf", "neutron-star"].includes(node.bodyKind)
            ? [node.name]
            : [],
        ),
      ]),
    ].filter((alias) => alias !== name),
    sourceLabel:
      topologySource === "host-catalogue"
        ? "NASA Exoplanet Archive"
        : `NASA Exoplanet Archive + ${topologySource.toUpperCase()}`,
    sourceUrl,
    summary:
      topology.id === "nea:system:pds 70"
        ? "Three planets in a young system. The dust ring near 74 au follows ALMA observations. Colours, structure, orbital phases and disk orientation are illustrative."
        : topology.id === GAIA14_ID
          ? "Two stars orbit in 34.54 days. Their circumbinary companion orbits in 1,344 days. Relative axes follow Kepler’s law, phases are illustrative."
          : `${cataloguedStarCount} catalogued stellar ${cataloguedStarCount === 1 ? "component" : "components"} and ${planets.length} admitted confirmed ${planets.length === 1 ? "planet" : "planets"}.`,
    cataloguedStarCount,
    cataloguedPlanetCount: planets.length,
    topologySource,
  });
}

function selectAnchorHost(hosts: readonly ExoplanetHostCatalogRecord[]) {
  return (
    hosts.find(
      (host) =>
        host.astrometry.distanceParsecs !== null && host.capabilities.hasThreeDimensionalPosition,
    ) ?? hosts[0]
  );
}

function createStellarComponent(
  nodeId: string,
  objectId: string,
  name: string,
  bodyKind: SystemBodyKind,
  hosts: readonly ExoplanetHostCatalogRecord[],
  anchor: ExoplanetHostCatalogRecord,
  distanceParsecs: number,
  system: CataloguedExoplanetSystem,
): StellarObject {
  const gaiaSourceId = /^gaia-catalog-(\d+)$/.exec(objectId)?.[1];
  const properties = hosts
    .flatMap((host) => host.multipleTopology?.componentProperties ?? [])
    .find((candidate) => candidate.nodeId === nodeId);
  const appearance = getCataloguedStellarAppearance(
    system.id === GAIA14_ID
      ? {
          nodeId,
          massSolar: nodeId === "A" ? 0.987 : 0.335,
          spectralType: nodeId === "A" ? "G" : "M",
        }
      : properties,
    bodyKind,
  );
  return Object.freeze({
    ...(bodyKind === "brown-dwarf" || bodyKind === "white-dwarf" ? { bodyKind } : {}),
    id: objectId,
    sourceId: gaiaSourceId ?? `topology:${system.id}:${objectId}`,
    designation: name,
    name,
    aliases: [],
    raDegrees: anchor.astrometry.raDegrees,
    decDegrees: anchor.astrometry.decDegrees,
    parallaxMas: anchor.astrometry.parallaxMas ?? 1_000 / distanceParsecs,
    parallaxErrorMas: 0,
    distanceParsecs,
    apparentMagnitudeG: appearance.apparentMagnitude,
    bpRp: appearance.bpRp,
    temperatureKelvin: appearance.temperatureKelvin,
    radiusSolar: appearance.radiusSolar,
    radiusBasis:
      bodyKind === "brown-dwarf"
        ? "Modelled brown-dwarf display radius from the catalogue body class."
        : properties?.massSolar
          ? "Modelled from the Multiple Star Catalog component mass."
          : appearance.basis === "neutral"
            ? "Illustrative solar-radius display fallback; catalogue component radius unavailable."
            : "Illustrative solar-radius display fallback; spectral class constrains colour, not radius.",
    catalogLabel: system.sourceLabel,
    catalogUrl: system.sourceUrl,
    astrometryBasis: `System anchor from ${anchor.name}; internal offset from checked-in topology.`,
    photometryBasis:
      appearance.basis === "spectral-type"
        ? `Modelled from MSC spectral class ${properties?.spectralType}.`
        : appearance.basis === "mass"
          ? "Modelled from the MSC component mass using a main-sequence approximation."
          : "Illustrative neutral display fallback; component photometry unavailable.",
    magnitudeLabel: appearance.magnitudeBand,
    colorIndexLabel: appearance.basis === "neutral" ? "Illustrative BP−RP" : "Modelled BP−RP",
    summary: `A catalogued stellar component of ${system.name}.`,
  });
}

function searchRank(system: CataloguedExoplanetSystem, query: string) {
  const name = system.name.toLocaleLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  return 2;
}
