import { SOLAR_OBJECTS, SOLAR_OBJECTS_BY_ID } from "../features/solar/solarCatalog";
import { SATELLITE_CATALOG_BY_ID } from "../features/solar/satelliteCatalog";
import { EXOMOON_SYSTEMS, STORM_58_MOONS } from "../features/stellar/exomoonCatalog";
import { expect, it } from "vitest";
import {
  diameterComparison,
  formatDiameterRatio,
  planetaryDiameterComparison,
} from "./diameterComparison";
it("preserves linear size for similar bodies and labels the magnified frame on either side", () => {
  expect(diameterComparison(0.5, "Earth", "Planet")).toEqual({
    reference: 72,
    object: 36,
    label: "Shared linear diameter scale",
  });
  for (const ratio of [0.00009, 1000]) {
    const view = diameterComparison(ratio, "Sun", "Horizon");
    expect(Math.max(view.reference, view.object)).toBe(72);
    const zoom = Number(view.label.match(/([\d,]+)×/)![1].replaceAll(",", ""));
    expect((view.object / view.reference) * (ratio < 1 ? 1 / zoom : zoom)).toBeCloseTo(ratio, 8);
    expect(view.label).toContain(ratio < 1 ? "Horizon" : "Sun");
  }
  expect(formatDiameterRatio(0.0003)).toBe("0.0003");
});

it("compares all other natural satellites with the Moon, and the Moon itself with Earth", () => {
  const moon = SOLAR_OBJECTS_BY_ID.get("moon")!;
  const earth = SOLAR_OBJECTS_BY_ID.get("earth")!;
  expect(planetaryDiameterComparison(moon)).toEqual({
    reference: "Earth",
    ratio: moon.physicalRadiusKm / earth.physicalRadiusKm,
  });
  expect(planetaryDiameterComparison(earth)).toBeNull();
  for (const body of SOLAR_OBJECTS.filter(({ type, id }) => type === "moon" && id !== "moon")) {
    const record = SATELLITE_CATALOG_BY_ID.get(body.id);
    if (record && record.physicalRadiusKm == null) {
      expect(planetaryDiameterComparison(body), body.name).toBeNull();
    } else {
      expect(planetaryDiameterComparison(body), body.name).toEqual({
        reference: "Moon",
        ratio: body.physicalRadiusKm / moon.physicalRadiusKm,
      });
    }
  }
});

it("converts fitted exomoon radii from Earth units and keeps the host on the Earth scale", () => {
  for (const { host, moons } of EXOMOON_SYSTEMS) {
    expect(planetaryDiameterComparison(host)?.reference).toBe("Earth");
    for (const moon of moons) {
      expect(planetaryDiameterComparison(moon)?.reference).toBe("Moon");
    }
  }
  expect(
    STORM_58_MOONS.map((moon) => formatDiameterRatio(planetaryDiameterComparison(moon)!.ratio)),
  ).toEqual(["16.72", "23.91", "32.56"]);
});
