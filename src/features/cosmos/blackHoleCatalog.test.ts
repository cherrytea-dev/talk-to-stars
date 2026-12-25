import { getImportedBlackHoles } from "../compact-objects/importedBlackHoles";
import { BLACK_HOLE_PAIR_RECORDS } from "../compact-objects/blackHolePairCatalog";
import { getPairedBlackHoles } from "../compact-objects/importedBlackHolePairs";
import { describe, expect, it } from "vitest";
import {
  BLACK_HOLE_CATALOG,
  BLACK_HOLES_BY_ID,
  ATLAS_LANDMARKS,
  getBlackHolesForGalaxy,
  getBlackHoleForSystem,
  getBlackHoleSystemId,
  isWithinBlackHoleFrame,
  formatBlackHoleMass,
  schwarzschildRadiusKm,
  isBlackHoleMarkerVisible,
} from "./blackHoleCatalog";
import {
  GALACTIC_LANDMARKS_BY_ID,
  getGalacticLandmarkArrivalDistance,
  getGalacticLandmarkPhysicalRadius,
  getGalacticLandmarkPosition,
} from "./galacticLandmarks";
import { PARSEC_DISPLAY_UNITS } from "../stellar/coordinates";
import { LOCAL_GROUP_OBJECTS_BY_ID } from "./localGroupCatalog";
import { LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID } from "../extragalactic/localGroupRuntimeCatalogue";
import { CLUSTER_SCALE_GALAXIES_BY_ID } from "../extragalactic/clusterScaleCatalog";
import { LOCAL_VOLUME_GALAXIES_BY_ID } from "../extragalactic/localVolumeRuntimeCatalog";
import { buildNavigatorTree, searchNavigatorTree } from "../../catalog/navigatorTree";
import { buildLandmarkDataSections } from "../../labs/objectDataSources";
import {
  getBlackHolePhysicalModel,
  SGR_A_BLACK_HOLE_MODEL,
} from "../../engine/rendering/blackHolePhysics";
import { getBlackHoleLod } from "../../engine/rendering/blackHoleLod";

describe("black-hole atlas catalogue", () => {
  it("admits the curated and new Gaia targets and preserves the approved Sgr A* baseline", () => {
    const curated = BLACK_HOLE_CATALOG.filter(
      (o) => !o.id.startsWith("xrb:") && !o.id.startsWith("bh-pair:"),
    );
    expect(curated).toHaveLength(40);
    expect(curated.filter((o) => o.blackHole.candidate)).toHaveLength(23);
    expect(BLACK_HOLE_CATALOG.length).toBe(
      40 + getImportedBlackHoles(curated).length + getPairedBlackHoles().length,
    );
    expect(new Set(ATLAS_LANDMARKS.map(({ id }) => id)).size).toBe(ATLAS_LANDMARKS.length);
    const original = GALACTIC_LANDMARKS_BY_ID.get("sagittarius-a-star")!;
    const { blackHole, ...sgrA } = BLACK_HOLES_BY_ID.get(original.id)!;
    expect(sgrA).toEqual(original);
    expect(blackHole.referenceInclinationDegrees).toBe(85);
    expect(getGalacticLandmarkArrivalDistance(sgrA)).toBe(381);
    for (const object of BLACK_HOLE_CATALOG) {
      expect(object.massSolar).toBeGreaterThan(0);
      expect(object.raDegrees).toBeGreaterThanOrEqual(0);
      expect(object.raDegrees).toBeLessThan(360);
      expect(Math.abs(object.decDegrees)).toBeLessThanOrEqual(90);
      expect(object.sources.length).toBeGreaterThan(0);
      expect(object.sources.every(({ url }) => url.startsWith("https://"))).toBe(true);
      expect(getGalacticLandmarkPosition(object).toArray().every(Number.isFinite)).toBe(true);
      if (object.id !== original.id)
        expect(object.physicalRadiusKm).toBeCloseTo(schwarzschildRadiusKm(object.massSolar), 8);
    }
  });

  it("uses existing host distances without claiming individual extragalactic depth", () => {
    for (const object of BLACK_HOLE_CATALOG.filter(
      ({ blackHole }) => blackHole.distanceBasis === "adopted-host-distance",
    )) {
      const id = object.blackHole.hostGalaxyId;
      const expected =
        LOCAL_GROUP_OBJECTS_BY_ID.get(id)?.distanceParsecs ??
        LOCAL_GROUP_RUNTIME_CATALOGUE_BY_ID.get(id)?.radialCoordinate.distanceParsecs ??
        CLUSTER_SCALE_GALAXIES_BY_ID.get(id)?.distanceParsecs ??
        LOCAL_VOLUME_GALAXIES_BY_ID.get(id)?.distanceParsecs ??
        BLACK_HOLE_PAIR_RECORDS.find((r) => r.host.id === id)?.distanceParsecs;
      expect(object.distanceParsecs).toBe(expected);
      expect(object.blackHole.distanceNote).toContain("depth is unresolved");
    }
    expect(getBlackHolesForGalaxy("triangulum-galaxy").map(({ id }) => id)).toEqual(["m33-x-7"]);
    expect(BLACK_HOLES_BY_ID.get("m33-x-7")!.blackHole.massNote).toContain("≈11");
  });

  it("distinguishes dormant lenses and active display models and discloses their evidence", () => {
    for (const id of ["gaia-bh1", "gaia-bh2", "gaia-bh3", "m31-star", "m32-black-hole"]) {
      const object = BLACK_HOLES_BY_ID.get(id)!;
      expect(object.representation).toContain("no luminous accretion disk");
      const sections = buildLandmarkDataSections(object);
      expect(sections.find(({ id }) => id === "position")!.basis).toContain(
        object.blackHole.distanceNote,
      );
      expect(sections.find(({ id }) => id === "dimensions")!.basis).toContain(
        object.blackHole.massNote,
      );
    }
    expect(BLACK_HOLES_BY_ID.get("cygnus-x-1")!.representation).toContain("orientation is assumed");
    expect(formatBlackHoleMass(21.2)).toBe("21.2 Suns");
    expect(formatBlackHoleMass(6.5e9)).toBe("6.5 billion Suns");
  });

  it("scales radius and gravitational time by each object's mass", () => {
    const stellar = getBlackHolePhysicalModel(21.2);
    const giant = getBlackHolePhysicalModel(6.5e9);
    expect(giant.gravitationalTimeSeconds / stellar.gravitationalTimeSeconds).toBeCloseTo(
      6.5e9 / 21.2,
      3,
    );
    expect(SGR_A_BLACK_HOLE_MODEL.schwarzschildRadiusKm).toBeCloseTo(
      schwarzschildRadiusKm(4.3e6),
      8,
    );
    for (const mass of [0, -1, NaN, Infinity])
      expect(() => getBlackHolePhysicalModel(mass)).toThrow(RangeError);
    for (const id of ["cygnus-x-1", "gaia-bh1", "m31-star", "m87-star"]) {
      const object = BLACK_HOLES_BY_ID.get(id)!;
      expect(
        getBlackHoleLod(
          getGalacticLandmarkArrivalDistance(object),
          getGalacticLandmarkPhysicalRadius(object),
          95,
          900,
        ).resolvedOpacity,
      ).toBeGreaterThan(0.5);
    }
  });

  it("keeps arrivals representable at extragalactic distances and retains local frame hysteresis", () => {
    const object = BLACK_HOLES_BY_ID.get("m33-x-7")!;
    expect(getGalacticLandmarkArrivalDistance(object)).toBeGreaterThan(
      object.distanceParsecs * PARSEC_DISPLAY_UNITS * Number.EPSILON,
    );
    expect(isWithinBlackHoleFrame(PARSEC_DISPLAY_UNITS * 1.2, false)).toBe(false);
    expect(isWithinBlackHoleFrame(PARSEC_DISPLAY_UNITS * 1.2, true)).toBe(true);
    expect(getBlackHoleForSystem(getBlackHoleSystemId(object.id))?.id).toBe(object.id);
  });
});

describe("black-hole navigation", () => {
  it("reveals M31* when its selected host is resolved, without requiring a preselected black hole", () => {
    const object = BLACK_HOLES_BY_ID.get("m31-star")!;
    const state = {
      level: "local-group" as const,
      galaxyId: "milky-way",
      systemId: "sun",
      selectedId: "andromeda-galaxy",
      hostDiameterPixels: 300,
    };
    expect(isBlackHoleMarkerVisible(object, state)).toBe(true);
    expect(isBlackHoleMarkerVisible(object, { ...state, hostDiameterPixels: 3 })).toBe(false);
    expect(isBlackHoleMarkerVisible(object, { ...state, selectedId: "triangulum-galaxy" })).toBe(
      false,
    );
    expect(
      isBlackHoleMarkerVisible(object, { ...state, selectedId: object.id, hostDiameterPixels: 0 }),
    ).toBe(true);
    const discovered = buildNavigatorTree("milky-way", "all", [], "sun", true);
    expect(searchNavigatorTree(discovered, "M31*")).toHaveLength(1);
  });

  it("nests the nearby-galaxy batch under existing hosts with sourced mass conventions", () => {
    const tree = buildNavigatorTree("local-volume", "all");
    for (const [id, host] of [
      ["m81-star", "m81-pilot"],
      ["centaurus-a-black-hole", "centaurus-a-pilot"],
      ["ngc-4945-black-hole", "ungc-ngc4945"],
      ["ngc-4258-black-hole", "m106-pilot"],
    ]) {
      const object = BLACK_HOLES_BY_ID.get(id)!;
      expect(object.blackHole.hostGalaxyId).toBe(host);
      expect(object.distanceParsecs).toBe(LOCAL_VOLUME_GALAXIES_BY_ID.get(host)!.distanceParsecs);
      const result = searchNavigatorTree(tree, object.name).find(
        ({ node }) => node.entity.id === id,
      )!;
      expect(result.breadcrumb).toContain(LOCAL_VOLUME_GALAXIES_BY_ID.get(host)!.name);
      expect(result.breadcrumb).toContain("Black holes");
    }
    expect(BLACK_HOLES_BY_ID.get("m81-star")!.massSolar).toBe(47_800_000);
    expect(BLACK_HOLES_BY_ID.get("m81-star")!.blackHole.massNote).toContain("+0.7/−1.0");
    expect(BLACK_HOLES_BY_ID.get("centaurus-a-black-hole")!.blackHole.massNote).toContain("3σ");
    expect(BLACK_HOLES_BY_ID.get("ngc-4258-black-hole")!.blackHole.evidence).toBe("maser-dynamics");
  });
  it("finds all Galactic black holes in their own group", () => {
    const tree = buildNavigatorTree("milky-way", "all");
    for (const object of getBlackHolesForGalaxy("milky-way")) {
      const result = searchNavigatorTree(tree, object.name).find(
        ({ node }) => node.entity.id === object.id,
      );
      expect(result).toBeDefined();
      if (object.id !== "sagittarius-a-star")
        expect(result!.breadcrumb).toContain("Stellar black holes");
    }
    expect(searchNavigatorTree(tree, "Gaia DR3 4318465066420528000")[0].node.entity.id).toBe(
      "gaia-bh3",
    );
  });

  it("nests Local Group targets under the correct galaxy in both census scopes", () => {
    for (const scope of ["galaxy", "local-volume"] as const) {
      const tree = buildNavigatorTree(scope, "all");
      for (const [name, host] of [
        ["M31*", "Andromeda Galaxy"],
        ["M33 X-7", "Triangulum Galaxy"],
        ["M32 central black hole", "M32"],
        ["LMC X-1", "Large Magellanic Cloud"],
        ["LMC X-3", "Large Magellanic Cloud"],
      ]) {
        const result = searchNavigatorTree(tree, name)[0];
        expect(result?.breadcrumb).toContain(host);
        expect(result?.breadcrumb).toContain("Black holes");
      }
    }
  });

  it("finds M87* under its existing Virgo member and restores a black-hole local scope", () => {
    const result = searchNavigatorTree(buildNavigatorTree("cluster-scale", "all"), "M87*")[0];
    expect(result.breadcrumb).toContain("NGC 4486");
    const local = buildNavigatorTree("solar", "all", [], "m31-star-system");
    expect(searchNavigatorTree(local, "M31*")[0]?.node.entity.id).toBe("m31-star");
    const galaxy = buildNavigatorTree(
      "milky-way",
      "all",
      [],
      "sun",
      false,
      [],
      [],
      "andromeda-galaxy",
    );
    expect(galaxy[0].label).toBe("Andromeda Galaxy");
    expect(searchNavigatorTree(galaxy, "Gaia BH1")).toHaveLength(0);
    expect(searchNavigatorTree(galaxy, "M31*")).toHaveLength(1);
  });
});
