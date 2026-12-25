export const GAIA_DR4_EPOCH = 2017.5;
export const GAIA_DR4_ARCHIVE_URL = "https://gea.esac.esa.int/archive/";
export const GAIA_DR4_TABLE_URLS = {
  gaia_source: "https://gaia.aip.de/metadata/gaiadr4/gaia_source/",
  nearest_stars_dynamics: "https://gaia.aip.de/metadata/gaiadr4/nearest_stars_dynamics/",
} as const;

export type GaiaDr4DataProduct = keyof typeof GAIA_DR4_TABLE_URLS;
export type GaiaDr4Measurement = readonly [
  dr3Id: string,
  dr4Id: string,
  raDegrees: number,
  decDegrees: number,
  parallaxMas: number | null,
  parallaxErrorMas: number | null,
  pmRaMasYr: number | null,
  pmDecMasYr: number | null,
  magnitudeG: number | null,
  bpRp: number | null,
  temperatureKelvin: number | null,
  ruwe: number | null,
  matchDistanceMas: number | null,
  matchMagnitudeDifference: number | null,
];

export interface GaiaDr4Evidence {
  dataProduct: GaiaDr4DataProduct;
  measurement: GaiaDr4Measurement;
}

interface GaiaDr4Snapshot {
  schemaVersion: 1;
  dataProduct: GaiaDr4DataProduct;
  sources: GaiaDr4Measurement[];
}

let lookup: Promise<Map<string, GaiaDr4Evidence>> | undefined;

/** The index uses release-qualified identity. Input IDs refer to the DR3 side. */
export async function fetchGaiaDr4Evidence(dr3Id: string): Promise<GaiaDr4Evidence | undefined> {
  if (!/^\d{10,19}$/.test(dr3Id)) return undefined;
  lookup ??= loadSnapshot().catch((error: unknown) => {
    lookup = undefined;
    throw error;
  });
  return (await lookup).get(dr3Id);
}

async function loadSnapshot(): Promise<Map<string, GaiaDr4Evidence>> {
  const response = await fetch("/catalog/gaia-dr4/sources.json");
  if (!response.ok) throw new Error(`Gaia DR4 snapshot: HTTP ${response.status}`);
  const snapshot = (await response.json()) as GaiaDr4Snapshot;
  if (snapshot.schemaVersion !== 1 || !Object.hasOwn(GAIA_DR4_TABLE_URLS, snapshot.dataProduct)) {
    throw new Error("Unsupported Gaia DR4 snapshot");
  }
  return new Map(
    snapshot.sources.map((measurement) => [
      measurement[0],
      { dataProduct: snapshot.dataProduct, measurement },
    ]),
  );
}
