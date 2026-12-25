import type { StellarObject } from "../stellar/stellarCatalog";
import type { ExoplanetObject, KnownStellarSystem } from "../stellar/stellarSystemCatalog";
import type { AtlasLevel } from "../atlas/atlasLevels";
import {
  getGalaxyDiameterDisplayUnits,
  getGalaxyPosition,
  LOCAL_GROUP_OBJECTS_BY_ID,
} from "../cosmos/localGroupCatalog";

export const MEOWSA_SYSTEM_ID = "meowsa-system";
export const MEOWSA_STAR_ID = "meowsa";
export const KOTIKA_PLANET_ID = "kotika";
export const MEOWSA_HOST_GALAXY_ID = "andromeda-galaxy";
const MEOWSA_DISCOVERY_RADIUS_IN_HOST_DIAMETERS = 1.35;

// A deliberately fictional point inside M31's projected optical disk. Keeping the
// coordinates here, outside the scientific catalogues, makes the exception explicit.
export const MEOWSA_STAR: StellarObject = Object.freeze({
  id: MEOWSA_STAR_ID,
  sourceId: "FICTIONAL-MEOWSA",
  designation: "Мяуса · семейная пасхалка",
  name: "Мяуса",
  aliases: ["Meowsa"],
  raDegrees: 10.78,
  decDegrees: 41.34,
  parallaxMas: 1000 / 765_000,
  parallaxErrorMas: 0,
  distanceParsecs: 765_000,
  apparentMagnitudeG: 24,
  bpRp: 0.82,
  temperatureKelvin: 5_772,
  radiusSolar: 1,
  radiusBasis: "Вымышленный радиус: одна солнечная единица.",
  catalogLabel: "FICTIONAL FAMILY EASTER EGG",
  astrometryBasis: "Вымышленная позиция внутри проекции галактики Андромеды.",
  photometryBasis: "Художественные параметры, близкие к Солнцу.",
  magnitudeLabel: "fictional",
  colorIndexLabel: "fictional",
  summary: "Вымышленная солнцеподобная звезда с кошачьими ушками, спрятанная в Андромеде.",
  fictional: true,
});

export const KOTIKA_PLANET: ExoplanetObject = Object.freeze({
  id: KOTIKA_PLANET_ID,
  name: "Планета Котика",
  aliases: ["Kotika"],
  systemId: MEOWSA_SYSTEM_ID,
  hostName: "Мяуса",
  sourceUrl: "",
  radiusEarth: 1.04,
  massEarth: 1,
  semimajorAxisAu: 1,
  orbitalPeriodDays: 365.25,
  eccentricity: 0.0167,
  phaseRadians: 0.72,
  color: "#e88945",
  summary: "Вымышленный тёплый оранжевый мир с морями, материками и кошачьими ушками.",
  fictional: true,
});

export const MEOWSA_SYSTEM: KnownStellarSystem = Object.freeze({
  id: MEOWSA_SYSTEM_ID,
  name: "Система Мяусы",
  aliases: ["Мяуса", "Meowsa system"],
  sourceLabel: "FICTIONAL FAMILY EASTER EGG",
  sourceUrl: "",
  summary: "Семейная пасхалка: вымышленная звезда Мяуса и её Планета Котика в Андромеде.",
  fictional: true,
});

export function isMeowsaSystemObject(id: string) {
  return id === MEOWSA_SYSTEM_ID || id === MEOWSA_STAR_ID || id === KOTIKA_PLANET_ID;
}

export function isInsideMeowsaDiscoveryZone(position: readonly number[]) {
  const host = LOCAL_GROUP_OBJECTS_BY_ID.get(MEOWSA_HOST_GALAXY_ID);
  if (!host || position.length < 3) return false;

  const centre = getGalaxyPosition(host);
  const dx = position[0] - centre.x;
  const dy = position[1] - centre.y;
  const dz = position[2] - centre.z;
  const discoveryRadius =
    getGalaxyDiameterDisplayUnits(host) * MEOWSA_DISCOVERY_RADIUS_IN_HOST_DIAMETERS;
  return dx * dx + dy * dy + dz * dz <= discoveryRadius * discoveryRadius;
}

export function shouldShowMeowsaSystem(
  atlasLevel: AtlasLevel,
  stellarSystemId: string,
  cameraPosition: readonly number[],
) {
  const isNearbyAndromedaContext =
    (atlasLevel === "galactic" || atlasLevel === "local-group") &&
    isInsideMeowsaDiscoveryZone(cameraPosition);
  return (
    isNearbyAndromedaContext ||
    ((atlasLevel === "body" || atlasLevel === "planetary" || atlasLevel === "solar") &&
      stellarSystemId === MEOWSA_SYSTEM_ID)
  );
}

export function shouldHideMeowsaHostGalaxy(
  atlasLevel: AtlasLevel,
  stellarSystemId: string,
  galaxyId: string,
) {
  const isLocalSystemLevel =
    atlasLevel === "body" || atlasLevel === "planetary" || atlasLevel === "solar";
  return (
    isLocalSystemLevel && stellarSystemId === MEOWSA_SYSTEM_ID && galaxyId === MEOWSA_HOST_GALAXY_ID
  );
}
