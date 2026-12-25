import { describe, expect, it } from "vitest";
import {
  DEFAULT_ATLAS_HOST_CHAIN,
  createAtlasHostChain,
  decodeAtlasHostChain,
  encodeAtlasHostChain,
  getAtlasHostId,
  getAtlasHostPath,
  withStellarSystemHost,
} from "./atlasHostChain";

describe("atlas host chain", () => {
  it("round-trips a resolved non-stellar region without replacing its stellar parent", () => {
    const chain = createAtlasHostChain({ localStructureId: "crab-nebula" });
    expect(chain.stellarSystemId).toBe("sun");
    expect(withStellarSystemHost(chain, "gaia-trappist-1").localStructureId).toBeUndefined();
    expect(getAtlasHostId(chain, "solar")).toBe("crab-nebula");
    expect(getAtlasHostId(chain, "stellar")).toBe("crab-nebula");
    expect(getAtlasHostPath(chain)).toEqual(["Local Group", "Milky Way", "Crab Nebula"]);
    expect(decodeAtlasHostChain(encodeAtlasHostChain(chain))).toEqual(chain);
    expect(createAtlasHostChain({ ...chain, localStructureId: undefined })).toEqual(
      DEFAULT_ATLAS_HOST_CHAIN,
    );
  });

  it("resolves the active host at every atlas level", () => {
    const chain = withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, "gaia-trappist-1");

    expect(getAtlasHostId(chain, "galaxy-cluster")).toBe("nearby-cluster-volume");
    expect(getAtlasHostId(chain, "supercluster-basin")).toBe("laniakea");
    expect(getAtlasHostId(chain, "solar")).toBe("gaia-trappist-1");
    expect(getAtlasHostId(chain, "stellar")).toBe("solar-neighbourhood");
    expect(getAtlasHostId(chain, "galactic")).toBe("milky-way");
    expect(getAtlasHostId(chain, "local-group")).toBe("local-group");
    expect(getAtlasHostId(chain, "observable-universe")).toBe("observer-event");
    expect(getAtlasHostPath(chain)).toEqual([
      "Local Group",
      "Milky Way",
      "Solar neighbourhood",
      "TRAPPIST-1",
    ]);
  });

  it("round-trips a safe chain and rejects malformed values", () => {
    const encoded = encodeAtlasHostChain(DEFAULT_ATLAS_HOST_CHAIN);
    expect(decodeAtlasHostChain(encoded)).toEqual(DEFAULT_ATLAS_HOST_CHAIN);
    expect(decodeAtlasHostChain("local-group,milky-way,../../bad,sun")).toBeNull();
    expect(decodeAtlasHostChain("local-group,milky-way,sun")).toBeNull();
  });

  it("fills the L7 host when decoding a legacy four-field chain", () => {
    expect(decodeAtlasHostChain("local-group,milky-way,solar-neighbourhood,sun")).toEqual(
      DEFAULT_ATLAS_HOST_CHAIN,
    );
  });

  it("fills the L8 host when decoding a legacy five-field chain", () => {
    expect(
      decodeAtlasHostChain("local-group,milky-way,solar-neighbourhood,sun,nearby-cluster-volume"),
    ).toEqual(DEFAULT_ATLAS_HOST_CHAIN);
  });

  it("round-trips namespaced catalogue system identifiers", () => {
    const chain = withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, "wds:system:10283+2534");

    expect(chain.stellarSystemId).toBe("wds:system:10283+2534");
    expect(decodeAtlasHostChain(encodeAtlasHostChain(chain))).toEqual(chain);
  });

  it("round-trips generated catalogue system identifiers with internal spaces", () => {
    const systemId = "nea:system:tyc 1422-614-1";
    const chain = withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, systemId);

    expect(chain.stellarSystemId).toBe(systemId);
    expect(decodeAtlasHostChain(encodeAtlasHostChain(chain))).toEqual(chain);
  });

  it("rejects leading and trailing whitespace in catalogue system identifiers", () => {
    expect(withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, " nea:system:tyc-1422-614-1")).toEqual(
      DEFAULT_ATLAS_HOST_CHAIN,
    );
    expect(withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, "nea:system:tyc-1422-614-1 ")).toEqual(
      DEFAULT_ATLAS_HOST_CHAIN,
    );
  });

  it("names the Kepler-16 system in the shared host path", () => {
    expect(getAtlasHostPath(withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, "kepler-16"))).toEqual([
      "Local Group",
      "Milky Way",
      "Solar neighbourhood",
      "Kepler-16",
    ]);
  });

  it("names the Alpha Centauri triple in the shared host path", () => {
    expect(
      getAtlasHostPath(withStellarSystemHost(DEFAULT_ATLAS_HOST_CHAIN, "alpha-centauri")),
    ).toEqual(["Local Group", "Milky Way", "Solar neighbourhood", "Alpha Centauri"]);
  });

  it("names the SMC resolved-population host chain", () => {
    expect(
      getAtlasHostPath({
        galaxyGroupId: "local-group",
        galaxyId: "small-magellanic-cloud",
        stellarNeighbourhoodId: "smc-resolved-cepheids",
        stellarSystemId: "smc-unresolved-systems",
      }),
    ).toEqual([
      "Local Group",
      "Small Magellanic Cloud",
      "Resolved Cepheid field",
      "Unresolved stellar systems",
    ]);
  });
});
