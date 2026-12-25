import { describe, expect, it } from "vitest";

import {
  LOCAL_GROUP_RUNTIME_GALAXIES,
  LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID,
  LOCAL_GROUP_RUNTIME_MARKERS,
  LOCAL_GROUP_RUNTIME_OBJECTS,
} from "./localGroupRuntimeGalaxyCatalog";

describe("Local Group runtime galaxy models", () => {
  it("publishes exactly the records with measured 3D half-light ellipses", () => {
    expect(LOCAL_GROUP_RUNTIME_GALAXIES).toHaveLength(85);
    expect(LOCAL_GROUP_RUNTIME_MARKERS).toHaveLength(12);
    expect(LOCAL_GROUP_RUNTIME_OBJECTS).toHaveLength(97);
    expect(LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.size).toBe(97);
    expect(
      LOCAL_GROUP_RUNTIME_GALAXIES.every(
        (object) =>
          object.scientificRepresentation === "published-half-light-model" &&
          object.majorDiameterParsecs > 0 &&
          object.minorDiameterParsecs > 0 &&
          object.minorDiameterParsecs <= object.majorDiameterParsecs,
      ),
    ).toBe(true);
  });

  it("publishes incomplete structures only as zero-extent symbolic markers", () => {
    expect(
      LOCAL_GROUP_RUNTIME_MARKERS.every(
        (object) =>
          object.scientificRepresentation === "catalogue-marker" &&
          object.extentDefinition === "no published display ellipse" &&
          object.majorDiameterParsecs === 0 &&
          object.minorDiameterParsecs === 0,
      ),
    ).toBe(true);
    expect(LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("mcconnachie-andromeda-xviii")).toMatchObject({
      scientificRepresentation: "catalogue-marker",
      majorDiameterParsecs: 0,
      positionAngleDegrees: 0,
      status: "Observed",
    });
  });

  it("preserves NGC 6822's measured orientation and half-light extent", () => {
    expect(LOCAL_GROUP_RUNTIME_GALAXIES_BY_ID.get("ngc-6822")).toMatchObject({
      catalogueMorphology: "dIrr",
      distanceParsecs: 459_000,
      majorDiameterParsecs: 708,
      minorDiameterParsecs: 538.08,
      positionAngleDegrees: 150,
      extentDefinition: "2 × published projected half-light radius",
      status: "Derived",
    });
  });

  it("does not duplicate the four existing visual anchors", () => {
    const ids = new Set(LOCAL_GROUP_RUNTIME_GALAXIES.map((object) => object.id));
    expect(ids.has("andromeda-galaxy")).toBe(false);
    expect(ids.has("triangulum-galaxy")).toBe(false);
    expect(ids.has("large-magellanic-cloud")).toBe(false);
    expect(ids.has("small-magellanic-cloud")).toBe(false);
  });
});
