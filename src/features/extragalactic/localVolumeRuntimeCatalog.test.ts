import { describe, expect, it } from "vitest";

import { LOCAL_VOLUME_GALAXIES } from "./localVolumeRuntimeCatalog";

describe("L6 Local Volume runtime catalogue", () => {
  it("contains the UNGC census without duplicating the Local Group", () => {
    expect(LOCAL_VOLUME_GALAXIES).toHaveLength(502);
    expect(LOCAL_VOLUME_GALAXIES.map((object) => object.id)).not.toContain("ungc-sag-dsph");
    expect(LOCAL_VOLUME_GALAXIES.map((object) => object.id)).not.toContain("andromeda-pilot");
    expect(LOCAL_VOLUME_GALAXIES.map((object) => object.id)).not.toContain("triangulum-pilot");
    expect(LOCAL_VOLUME_GALAXIES.every((object) => object.sources.length >= 1)).toBe(true);
    expect(
      LOCAL_VOLUME_GALAXIES.filter((object) => object.representation === "observed-cutout"),
    ).toHaveLength(10);
    expect(
      LOCAL_VOLUME_GALAXIES.every(
        (object) => object.majorDiameterParsecs > 0 && object.distanceParsecs <= 8_000_000,
      ),
    ).toBe(true);
  });

  it("does not invent shape or orientation for catalogue-only galaxies", () => {
    const markers = LOCAL_VOLUME_GALAXIES.filter(
      (object) => object.representation !== "observed-cutout",
    );
    expect(markers.length).toBeGreaterThan(450);
    expect(
      markers.every(
        (object) =>
          object.positionAngleDegrees === 0 &&
          object.majorDiameterParsecs === object.minorDiameterParsecs &&
          object.scientificRepresentation === "catalogue-marker",
      ),
    ).toBe(true);
  });

  it("keeps the census inside the nearby 8 Mpc volume", () => {
    expect(Math.max(...LOCAL_VOLUME_GALAXIES.map((object) => object.distanceParsecs))).toBe(
      8_000_000,
    );
  });
});
