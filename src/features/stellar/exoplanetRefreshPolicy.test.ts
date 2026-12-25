import { describe, expect, it } from "vitest";

import { previewNasaExoplanetRefresh } from "./exoplanetRefreshPolicy";
import type { NasaPsCompParsRow } from "./nasaExoplanetNormalizer";

const CURRENT: readonly NasaPsCompParsRow[] = [
  row("Current b", "GJ 887", { pl_orbper: 10 }),
  row("Removed b", "GJ 887", { pl_orbper: 20 }),
];

describe("NASA exoplanet refresh policy", () => {
  it("auto-admits only new rows with an already resolved host", () => {
    const preview = previewNasaExoplanetRefresh(
      {
        retrievedAt: "2026-11-13T00:00:00.000Z",
        sourceRevision: "sha256:next",
        sourceUrl: "https://example.test/nasa",
        rows: [
          row("Current b", "GJ 887", { pl_orbper: 11 }),
          row("New b", "GJ 887"),
          row("Unknown b", "Brand New Host"),
        ],
      },
      CURRENT,
    );

    expect(preview.newRows.map(({ pl_name }) => pl_name)).toEqual(["New b", "Unknown b"]);
    expect(preview.changedRows.map(({ key }) => key)).toEqual(["Current b\u0000GJ 887"]);
    expect(preview.removedRows.map(({ pl_name }) => pl_name)).toEqual(["Removed b"]);
    expect(preview.newHostNames).toEqual(["Brand New Host"]);
    expect(preview.automaticAdditions.map(({ name }) => name)).toEqual(["New b"]);
    expect(preview.admission.rejected[0]).toMatchObject({
      candidate: { name: "Unknown b" },
      reasons: expect.arrayContaining(["missing-host-crossmatch"]),
    });
    expect(preview.requiresReview).toBe(true);
  });

  it("reports duplicate source keys instead of silently picking the last row", () => {
    const duplicate = row("New b", "GJ 887");
    const preview = previewNasaExoplanetRefresh(
      {
        retrievedAt: "2026-11-13T00:00:00.000Z",
        sourceRevision: "sha256:duplicate",
        sourceUrl: "https://example.test/nasa",
        rows: [duplicate, duplicate],
      },
      [],
    );

    expect(preview.duplicateKeys).toEqual(["New b\u0000GJ 887"]);
    expect(preview.automaticAdditions).toEqual([]);
    expect(preview.admission.rejected[0].reasons).toContain("duplicate-in-snapshot");
    expect(preview.requiresReview).toBe(true);
  });
});

function row(
  pl_name: string,
  hostname: string,
  overrides: Partial<NasaPsCompParsRow> = {},
): NasaPsCompParsRow {
  return {
    pl_name,
    hostname,
    sy_snum: 1,
    cb_flag: 0,
    pl_rade: 1.1,
    pl_bmasse: 1.2,
    st_mass: 0.5,
    pl_orbsmax: 0.1,
    pl_orbper: 12,
    pl_orbeccen: 0.02,
    ...overrides,
  };
}
