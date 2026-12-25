import { describe, expect, it } from "vitest";

import {
  LOCAL_GROUP_CATALOGUE_MARKERS,
  LOCAL_GROUP_ORIENTED_MODELS,
  LOCAL_GROUP_RUNTIME_CATALOGUE,
  LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID,
} from "./localGroupRuntimeCatalogue";

describe("Local Group runtime catalogue adapter", () => {
  it("classifies every source record without fabricating geometry", () => {
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE).toHaveLength(102);
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.size).toBe(102);
    expect(LOCAL_GROUP_ORIENTED_MODELS).toHaveLength(85);
    expect(LOCAL_GROUP_CATALOGUE_MARKERS).toHaveLength(12);
    expect(
      LOCAL_GROUP_CATALOGUE_MARKERS.every(
        (entry) => entry.model === null && entry.displayKind === "catalogue-marker",
      ),
    ).toBe(true);
  });

  it("keeps the Milky Way as a host override instead of inventing a radial distance", () => {
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get("milky-way")).toMatchObject({
      catalogueRecordId: "mcconnachie-the-galaxy",
      identityStatus: "host-override",
      displayKind: "host-override",
      radialCoordinate: { kind: "missing", distanceParsecs: null },
      model: null,
    });
  });

  it("reuses only verified Atlas identities for crosswalk anchors", () => {
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get("andromeda-galaxy")).toMatchObject({
      catalogueRecordId: "mcconnachie-andromeda",
      identityStatus: "verified-crosswalk",
      displayKind: "existing-anchor",
      provenance: { crosswalkVerified: true },
    });
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get("ngc-6822")).toMatchObject({
      catalogueRecordId: "mcconnachie-ngc-6822",
      identityStatus: "verified-crosswalk",
      displayKind: "oriented-half-light-model",
      provenance: { crosswalkVerified: true },
    });
    expect(LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get("mcconnachie-andromeda-i")).toMatchObject({
      identityStatus: "catalogue-local",
      provenance: { crosswalkVerified: false },
    });
  });

  it("derives an oriented ellipse only from published structural fields", () => {
    const ngc6822 = LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get("ngc-6822");
    expect(ngc6822).toMatchObject({
      catalogueMorphology: "dIrr",
      morphologyFamily: "dwarf-irregular",
      model: {
        definition: "published-half-light-ellipse",
        majorDiameterParsecs: 708,
        minorDiameterParsecs: 538.08,
        positionAngleDegrees: 150,
        textureBasis: "derived-generic-stellar-density",
      },
    });
  });

  it("preserves the scientific subgroup hierarchy", () => {
    const counts = Object.fromEntries(
      ["milky-way", "andromeda", "rest"].map((subgroup) => [
        subgroup,
        LOCAL_GROUP_RUNTIME_CATALOGUE.filter((entry) => entry.subgroup === subgroup).length,
      ]),
    );
    expect(counts).toEqual({ "milky-way": 28, andromeda: 33, rest: 41 });
  });
});
