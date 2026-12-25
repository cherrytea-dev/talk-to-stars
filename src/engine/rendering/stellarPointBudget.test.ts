import { describe, expect, it } from "vitest";
import { FlightLab } from "./FlightLab";
import { STELLAR_OBJECTS } from "../../features/stellar/stellarCatalog";
import { CONSTELLATION_FIGURE_STELLAR_OBJECTS } from "../../features/cosmos/constellationSkyFigures";
import { NEUTRON_STAR_SPATIAL_OBJECTS } from "../../features/neutron-stars/neutronStarCatalog";
import { STELLAR_MAX_VISIBLE_SOURCES } from "../../features/stellar/stellarPointBudget";
import { type GaiaTileRecord } from "../../features/stellar/gaiaTileCatalog";

describe("shared stellar source budget", () => {
  it("reserves ATNF and curated points before allocating the union of Gaia cross-fade layers", () => {
    const record = (i: number) =>
      [
        String(i),
        i,
        0,
        -10,
        0,
        0,
        10,
        null,
        null,
        null,
        null,
        8,
        null,
        null,
        0,
        0,
        null,
      ] as GaiaTileRecord;
    const detail = Array.from({ length: 12_000 }, (_, i) => record(i));
    const overview = Array.from({ length: 12_000 }, (_, i) => record(i + 6_000));
    const curatedCount = STELLAR_OBJECTS.length + CONSTELLATION_FIGURE_STELLAR_OBJECTS.length;
    const drawn: GaiaTileRecord[][] = [];
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      promotedGaiaSourceIds: new Set(["1"]),
      stellarSpriteLayers: [{ positions: { length: curatedCount } }],
      pulsarCatalogueLayer: { objects: NEUTRON_STAR_SPATIAL_OBJECTS },
      gaiaTileStream: { getOverviewRecords: () => overview },
      updateGaiaPointLayer(
        _layer: unknown,
        _positions: unknown,
        _colors: unknown,
        records: GaiaTileRecord[],
      ) {
        drawn.push(records);
        return records.length;
      },
      updateStellarAppearance() {},
    }) as {
      updateStreamedGaia(records: readonly GaiaTileRecord[]): void;
      streamedGaiaRecords: GaiaTileRecord[];
      detailGaiaUnresolvedFluxFraction: number;
      overviewGaiaUnresolvedFluxFraction: number;
    };
    lab.updateStreamedGaia(detail);
    const unique = new Set(drawn.flatMap((records) => records.map((r) => r[0])));
    expect(
      unique.size +
        curatedCount +
        1 /* promoted */ +
        1 /* Sun */ +
        NEUTRON_STAR_SPATIAL_OBJECTS.length,
    ).toBe(STELLAR_MAX_VISIBLE_SOURCES);
    expect(unique.has("1")).toBe(false);
    expect(lab.streamedGaiaRecords).toHaveLength(unique.size);
    expect(lab.detailGaiaUnresolvedFluxFraction).toBeGreaterThan(0);
    expect(lab.overviewGaiaUnresolvedFluxFraction).toBeGreaterThan(0);
    // The same record in both layers is one physical source during the fade.
    expect(drawn[0].length + drawn[1].length).toBeGreaterThan(unique.size);
  });
});
