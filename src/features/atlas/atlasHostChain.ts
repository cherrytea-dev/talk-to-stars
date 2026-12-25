import type { AtlasLevel } from "./atlasLevels";

export interface AtlasHostChain {
  /** Resolved non-stellar spatial region at L3/L2. */
  localStructureId?: string;
  superclusterBasinId?: string;
  clusterScaleId?: string;
  galaxyGroupId: string;
  galaxyId: string;
  stellarNeighbourhoodId: string;
  stellarSystemId: string;
}

export const DEFAULT_ATLAS_HOST_CHAIN: AtlasHostChain = Object.freeze({
  superclusterBasinId: "laniakea",
  clusterScaleId: "nearby-cluster-volume",
  galaxyGroupId: "local-group",
  galaxyId: "milky-way",
  stellarNeighbourhoodId: "solar-neighbourhood",
  stellarSystemId: "sun",
});

const KNOWN_HOST_NAMES: Readonly<Record<string, string>> = Object.freeze({
  laniakea: "Laniakea",
  "nearby-cluster-volume": "Nearby cluster volume",
  "observer-event": "Observer event",
  "virgo-cluster": "Virgo Cluster",
  "fornax-cluster": "Fornax Cluster",
  "local-group": "Local Group",
  "unassigned-galaxy-group": "Galaxy group not assigned",
  "milky-way": "Milky Way",
  "small-magellanic-cloud": "Small Magellanic Cloud",
  "smc-resolved-cepheids": "Resolved Cepheid field",
  "smc-unresolved-systems": "Unresolved stellar systems",
  "solar-neighbourhood": "Solar neighbourhood",
  "andromeda-galaxy": "Andromeda Galaxy",
  "triangulum-galaxy": "Triangulum Galaxy",
  "large-magellanic-cloud": "Large Magellanic Cloud",
  "mcconnachie-m32": "M32",
  "vcc-1316": "M87",
  "cygnus-x-1-system": "Cygnus X-1",
  "gaia-bh1-system": "Gaia BH1",
  "gaia-bh2-system": "Gaia BH2",
  "gaia-bh3-system": "Gaia BH3",
  "v404-cygni-system": "V404 Cygni",
  "m31-star-system": "M31*",
  "m33-x-7-system": "M33 X-7",
  "m32-black-hole-system": "M32 central black hole",
  "lmc-x-1-system": "LMC X-1",
  "lmc-x-3-system": "LMC X-3",
  "m87-star-system": "M87*",
  "crab-nebula": "Crab Nebula",
  sun: "Solar System",
  "gaia-trappist-1": "TRAPPIST-1",
  "kepler-16": "Kepler-16",
  "alpha-centauri": "Alpha Centauri",
});

// Imported catalogue identifiers are namespaced and may preserve catalogue
// names with internal spaces (for example `nea:system:tyc 1422-614-1`). Keep
// the host chain opaque: URLSearchParams encodes the spaces, while commas and
// leading/trailing whitespace remain invalid because they make the chain
// ambiguous.
const HOST_ID_PATTERN = /^[a-z0-9](?:[a-z0-9:._+ -]{0,158}[a-z0-9:._+-])?$/i;

export function createAtlasHostChain(input: Partial<AtlasHostChain> = {}): AtlasHostChain {
  return {
    ...(validHostId(input.localStructureId) ? { localStructureId: input.localStructureId } : {}),
    superclusterBasinId:
      validHostId(input.superclusterBasinId) ?? DEFAULT_ATLAS_HOST_CHAIN.superclusterBasinId,
    clusterScaleId: validHostId(input.clusterScaleId) ?? DEFAULT_ATLAS_HOST_CHAIN.clusterScaleId,
    galaxyGroupId: validHostId(input.galaxyGroupId) ?? DEFAULT_ATLAS_HOST_CHAIN.galaxyGroupId,
    galaxyId: validHostId(input.galaxyId) ?? DEFAULT_ATLAS_HOST_CHAIN.galaxyId,
    stellarNeighbourhoodId:
      validHostId(input.stellarNeighbourhoodId) ?? DEFAULT_ATLAS_HOST_CHAIN.stellarNeighbourhoodId,
    stellarSystemId: validHostId(input.stellarSystemId) ?? DEFAULT_ATLAS_HOST_CHAIN.stellarSystemId,
  };
}

export function withStellarSystemHost(chain: AtlasHostChain, stellarSystemId: string) {
  return createAtlasHostChain({ ...chain, stellarSystemId, localStructureId: undefined });
}

export function getAtlasHostId(chain: AtlasHostChain, level: AtlasLevel) {
  if (level === "observable-universe") return "observer-event";
  if (level === "supercluster-basin") {
    return chain.superclusterBasinId ?? DEFAULT_ATLAS_HOST_CHAIN.superclusterBasinId ?? "laniakea";
  }
  if (level === "galaxy-cluster") {
    return (
      chain.clusterScaleId ?? DEFAULT_ATLAS_HOST_CHAIN.clusterScaleId ?? "nearby-cluster-volume"
    );
  }
  if (level === "local-group" || level === "local-volume") return chain.galaxyGroupId;
  if (level === "galactic") return chain.galaxyId;
  if (chain.localStructureId && (level === "stellar" || level === "solar"))
    return chain.localStructureId;
  if (level === "stellar") return chain.stellarNeighbourhoodId;
  return chain.stellarSystemId;
}

export function getAtlasHostPath(chain: AtlasHostChain) {
  if (chain.localStructureId)
    return [chain.galaxyGroupId, chain.galaxyId, chain.localStructureId].map(getAtlasHostName);
  return [
    chain.galaxyGroupId,
    chain.galaxyId,
    chain.stellarNeighbourhoodId,
    chain.stellarSystemId,
  ].map(getAtlasHostName);
}

export function getAtlasHostName(id: string) {
  if (id.startsWith("atnf:")) return `PSR ${id.slice(5)}`;
  return (
    KNOWN_HOST_NAMES[id] ??
    id
      .split("-")
      .filter(Boolean)
      .map((part) => part[0]?.toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export function encodeAtlasHostChain(chain: AtlasHostChain) {
  return [
    chain.galaxyGroupId,
    chain.galaxyId,
    chain.stellarNeighbourhoodId,
    chain.stellarSystemId,
    chain.clusterScaleId ?? DEFAULT_ATLAS_HOST_CHAIN.clusterScaleId,
    chain.superclusterBasinId ?? DEFAULT_ATLAS_HOST_CHAIN.superclusterBasinId,
    ...(chain.localStructureId ? [chain.localStructureId] : []),
  ].join(",");
}

export function decodeAtlasHostChain(value: string | null): AtlasHostChain | null {
  if (!value) return null;
  const [
    galaxyGroupId,
    galaxyId,
    stellarNeighbourhoodId,
    stellarSystemId,
    clusterScaleId,
    superclusterBasinId,
    localStructureId,
    extra,
  ] = value.split(",");
  if (
    extra !== undefined ||
    !validHostId(galaxyGroupId) ||
    !validHostId(galaxyId) ||
    !validHostId(stellarNeighbourhoodId) ||
    !validHostId(stellarSystemId) ||
    (clusterScaleId !== undefined && !validHostId(clusterScaleId)) ||
    (superclusterBasinId !== undefined && !validHostId(superclusterBasinId)) ||
    (localStructureId !== undefined && !validHostId(localStructureId))
  ) {
    return null;
  }
  return createAtlasHostChain({
    galaxyGroupId,
    galaxyId,
    stellarNeighbourhoodId,
    stellarSystemId,
    clusterScaleId,
    superclusterBasinId,
    localStructureId,
  });
}

function validHostId(value: string | undefined) {
  return value && HOST_ID_PATTERN.test(value) ? value : undefined;
}
