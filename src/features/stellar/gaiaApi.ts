import type { StellarObject } from "./stellarCatalog";
import type { GaiaTileRecord } from "./gaiaTileCatalog";
import {
  fetchGaiaDr4Evidence,
  GAIA_DR4_EPOCH,
  GAIA_DR4_TABLE_URLS,
  type GaiaDr4DataProduct,
} from "./gaiaDr4Catalog";

export interface GaiaApiSource {
  sourceId: string;
  designation: string;
  raDegrees: number;
  decDegrees: number;
  parallaxMas: number;
  parallaxErrorMas: number | null;
  apparentMagnitudeG: number | null;
  bpRp: number | null;
  temperatureKelvin: number | null;
  dr4DataProduct?: GaiaDr4DataProduct;
}

export async function fetchGaiaSource(sourceId: string, signal?: AbortSignal) {
  if (!/^\d{10,22}$/.test(sourceId)) return null;
  signal?.throwIfAborted();
  const dr4 = await fetchGaiaDr4Evidence(sourceId).catch(() => undefined);
  signal?.throwIfAborted();
  if (dr4) {
    const [, dr4Id, ra, dec, parallax, error, , , magnitude, color, temperature, ruwe] =
      dr4.measurement;
    if (
      parallax !== null &&
      error !== null &&
      error > 0 &&
      parallax / error >= 5 &&
      (ruwe === null || ruwe <= 1.4)
    ) {
      return {
        sourceId,
        designation: `Gaia DR4 ${dr4Id}`,
        raDegrees: ra,
        decDegrees: dec,
        parallaxMas: parallax,
        parallaxErrorMas: error,
        apparentMagnitudeG: magnitude,
        bpRp: color,
        temperatureKelvin: temperature,
        dr4DataProduct: dr4.dataProduct,
      } satisfies GaiaApiSource;
    }
  }
  const response = await fetch(`/api/gaia/source/${sourceId}`, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Gaia catalogue service returned ${response.status}`);
  return (await response.json()) as GaiaApiSource;
}

export function gaiaApiSourceToStellarObject(source: GaiaApiSource): StellarObject {
  return {
    id: `gaia-catalog-${source.sourceId}`,
    sourceId: source.sourceId,
    designation: source.designation,
    name: source.designation,
    aliases: source.dr4DataProduct ? [`Gaia DR3 ${source.sourceId}`] : [],
    raDegrees: source.raDegrees,
    decDegrees: source.decDegrees,
    parallaxMas: source.parallaxMas,
    parallaxErrorMas: source.parallaxErrorMas ?? 0,
    apparentMagnitudeG: source.apparentMagnitudeG ?? 15,
    bpRp: source.bpRp ?? 0.9,
    temperatureKelvin: source.temperatureKelvin ?? undefined,
    ...(source.dr4DataProduct
      ? {
          catalogLabel: "Gaia DR4",
          catalogUrl: GAIA_DR4_TABLE_URLS[source.dr4DataProduct],
          astrometryKind: "catalogue-source" as const,
          astrometryBasis: `Gaia DR4 catalogue coordinates at J${GAIA_DR4_EPOCH}. Distance uses inverse parallax.`,
        }
      : {}),
    summary: source.dr4DataProduct
      ? "A Gaia DR4 source resolved from the local catalogue snapshot."
      : "A Gaia DR3 source resolved on demand through the catalogue TAP service.",
  };
}

export function getStreamedCatalogueLabel(sourceId: string) {
  return sourceId.length < 10 ? "Gaia Sky" : "Gaia DR3";
}

/** Convert a streamed catalogue tuple into a navigable stellar object. */
export function gaiaTileRecordToStellarObject(record: GaiaTileRecord): StellarObject {
  const sourceId = record[0];
  const catalogLabel = getStreamedCatalogueLabel(sourceId);
  const designation = `${catalogLabel} ${sourceId}`;
  return {
    id: `gaia-catalog-${sourceId}`,
    sourceId,
    designation,
    name: designation,
    catalogLabel,
    aliases: [],
    raDegrees: record[4],
    decDegrees: record[5],
    parallaxMas: record[6],
    parallaxErrorMas: record[7] ?? 0,
    apparentMagnitudeG: record[11],
    bpRp: record[12] ?? 0.9,
    temperatureKelvin: record[13] ?? undefined,
    summary: "A stellar source from the resident 3D catalogue tile.",
  };
}
