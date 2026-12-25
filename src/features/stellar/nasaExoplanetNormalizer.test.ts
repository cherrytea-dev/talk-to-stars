import { describe, expect, it } from "vitest";

import { normalizeNasaPsCompParsRow } from "./nasaExoplanetNormalizer";

const CONTEXT = {
  matchedHostObjectId: "gaia-example",
  sourceUrl: "https://exoplanetarchive.ipac.caltech.edu/TAP/sync",
} as const;

describe("NASA PSCompPars normalizer", () => {
  it("normalizes a single-star planet without inventing missing mass", () => {
    const candidate = normalizeNasaPsCompParsRow(
      {
        pl_name: "Example b",
        hostname: "Example",
        sy_snum: "1",
        pl_rade: "1.25",
        pl_bmasse: "",
        pl_orbsmax: "0.2",
        pl_orbper: "30",
        pl_orbeccen: "0.04",
      },
      CONTEXT,
    );

    expect(candidate).toMatchObject({
      externalId: "nea:pscomppars:example b",
      matchedHostObjectId: "gaia-example",
      hostNature: "star",
      orbitCentre: { kind: "host-object", objectId: null },
      radiusEarth: 1.25,
      massEarth: null,
      hostMassSolar: null,
      semimajorAxisAu: 0.2,
      orbitalPeriodDays: 30,
      eccentricity: 0.04,
    });
  });

  it("keeps an unresolved multiple system out of automatic admission", () => {
    const candidate = normalizeNasaPsCompParsRow(
      { pl_name: "Multiple b", hostname: "Multiple", sy_snum: 3 },
      CONTEXT,
    );

    expect(candidate.hostNature).toBe("multiple");
    expect(candidate.orbitCentre).toEqual({ kind: "unknown", objectId: null });
  });

  it("can represent a circumbinary centre when the cross-match supplies one", () => {
    const candidate = normalizeNasaPsCompParsRow(
      { pl_name: "Binary b", hostname: "Binary", sy_snum: 2, cb_flag: 1 },
      { ...CONTEXT, matchedOrbitCentreId: "binary-barycentre" },
    );

    expect(candidate.hostNature).toBe("binary");
    expect(candidate.orbitCentre).toEqual({
      kind: "system-barycentre",
      objectId: "binary-barycentre",
    });
  });

  it("accepts a catalogue-resolved stellar component in a wider multiple", () => {
    const candidate = normalizeNasaPsCompParsRow(
      { pl_name: "Nested b", hostname: "Nested A", sy_snum: 3 },
      {
        ...CONTEXT,
        matchedOrbitCentreId: "nested-system#component-a",
        matchedOrbitCentreKind: "stellar-component",
      },
    );

    expect(candidate.orbitCentre).toEqual({
      kind: "stellar-component",
      objectId: "nested-system#component-a",
    });
  });

  it("rejects a row without a stable planet name", () => {
    expect(() => normalizeNasaPsCompParsRow({ hostname: "Example" }, CONTEXT)).toThrow(
      "missing pl_name",
    );
  });
});
