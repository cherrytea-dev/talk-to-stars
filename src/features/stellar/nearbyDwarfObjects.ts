import snapshot from "./data/nearbyDwarfCatalog.snapshot.json";
import { getCataloguedStellarAppearance } from "./cataloguedStellarAppearance";
import type { StellarObject } from "./stellarCatalog";

export type NearbyDwarfRecord = (typeof snapshot.records)[number];
export const NEARBY_DWARF_SOURCE = snapshot.source;
export const NEARBY_DWARF_RECORDS: readonly NearbyDwarfRecord[] = snapshot.records;

// Some existing binary orbits identify a component without recording its spectral type.
export const NEARBY_WHITE_DWARF_IDS: ReadonlySet<string> = new Set(
  NEARBY_DWARF_RECORDS.filter((record) => record.bodyKind === "white-dwarf").map(
    (record) => record.id,
  ),
);

export function nearbyDwarfClass(record: NearbyDwarfRecord) {
  return record.bodyKind === "brown-dwarf" ? "Brown dwarf" : "White dwarf";
}

/** Existing components keep their approved coordinates, photometry and appearance. */
export const NEARBY_DWARF_OBJECTS: readonly StellarObject[] = NEARBY_DWARF_RECORDS.filter(
  (r) => !r.existingSystem && !r.existingObject,
).map((r) => {
  const brown = r.bodyKind === "brown-dwarf";
  const appearance = getCataloguedStellarAppearance(
    r.spectralType ? { nodeId: r.id, spectralType: r.spectralType } : undefined,
    brown ? "brown-dwarf" : "white-dwarf",
  );
  return {
    bodyKind: brown ? "brown-dwarf" : "white-dwarf",
    id: r.id,
    sourceId: r.gaiaSourceId ?? `20pc-${r.sourceSystemCode}`,
    name: r.name,
    aliases: r.aliases,
    designation: `${r.name} · ${r.spectralType ?? "spectral type unavailable"}`,
    raDegrees: r.raDegrees,
    decDegrees: r.decDegrees,
    parallaxMas: r.parallaxMas,
    parallaxErrorMas: r.parallaxErrorMas,
    apparentMagnitudeG: r.apparentMagnitudeG ?? undefined,
    // A model colour is disclosed separately; IR magnitudes never become optical G.
    bpRp: r.bpRp ?? (brown ? (r.spectralType ? appearance.bpRp : 4.5) : 0.2),
    temperatureKelvin: r.adoptedTemperatureKelvin ?? appearance.temperatureKelvin,
    radiusSolar: brown ? 0.1 : 0.012,
    radiusBasis: `Representative ${brown ? "0.1" : "0.012"} solar-radius display model; no object-specific measured radius imported.`,
    catalogLabel: NEARBY_DWARF_SOURCE.label,
    catalogUrl: NEARBY_DWARF_SOURCE.url,
    astrometryKind: r.componentCount > 1 ? "system-anchor" : "catalogue-source",
    astrometryBasis: `Published ICRS position at epoch ${r.positionEpochYear ?? "unspecified"}; ${r.astrometryReference}; inverse parallax with S/N ≥ 5. Coordinates remain at their catalogue epoch; no space-motion propagation.`,
    magnitudeLabel:
      r.apparentMagnitudeG === null ? "Illustrative visibility (G unavailable)" : "Gaia G",
    colorIndexLabel: r.bpRp === null ? "Modelled BP−RP" : "Gaia BP−RP",
    photometryBasis: `${r.bpRp === null ? "Illustrative colour proxy" : "Published Gaia optical photometry"}; temperature is ${r.adoptedTemperatureKelvin === null ? "a spectral display estimate or unavailable" : "the census adopted estimate"}. Infrared measurements are evidence only: ${r.infraredPhotometry.map((p) => `${p.band} = ${p.apparentMagnitude} mag`).join("; ") || "unavailable"}.`,
    photometryEvidence: r.infraredPhotometry.map((p) => ({
      ...p,
      sourceUrl: NEARBY_DWARF_SOURCE.url,
    })),
    displayRepresentation: `${brown ? "Illustrative banded atmosphere with temperature-graded scarlet wisps and enhanced inspection exposure; not magma, a measured cloud map or measured visible brightness." : "Illustrative stellar surface using the existing shared material; no observed surface map or infrared-to-visible reconstruction."} ${r.componentCount > 1 ? "Unresolved combined source; components and their orbits are not reconstructed." : "One catalogue component; companion membership and orbital geometry are not reconstructed."}`,
    summary: `${nearbyDwarfClass(r)}${r.spectralType ? ` · ${r.spectralType}` : " · no measured spectral type in this source"}. ${r.componentCount > 1 ? "Unresolved pair. " : ""}Nearby 20-pc census pilot; not a complete census.`,
  };
});
