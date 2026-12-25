import { describe, expect, it, vi } from "vitest";

import {
  fetchNasaExoplanetRefreshPayload,
  NASA_EXOPLANET_TAP_URL,
  parseNasaExoplanetCsv,
} from "./nasaExoplanetApi";

const CSV = `pl_name,hostname,sy_snum,cb_flag,pl_rade,pl_bmasse,st_mass,pl_orbsmax,pl_orbper,pl_orbeccen\n"Example, b",Example,1,0,1.1,1.2,0.5,0.1,12,0.02\n`;

describe("NASA exoplanet refresh transport", () => {
  it("parses quoted TAP CSV without performing catalogue mutations", () => {
    expect(parseNasaExoplanetCsv(CSV)).toEqual([
      expect.objectContaining({ pl_name: "Example, b", hostname: "Example", pl_orbper: "12" }),
    ]);
  });

  it("builds a replaceable read-only TAP request and fingerprints its response", async () => {
    const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      Promise.resolve(new Response(CSV, { status: 200 })),
    );
    const payload = await fetchNasaExoplanetRefreshPayload({ fetch });
    const request = fetch.mock.calls[0][0] as URL;

    expect(request.origin + request.pathname).toBe(NASA_EXOPLANET_TAP_URL);
    expect(request.searchParams.get("query")).toContain("from pscomppars order by pl_name");
    expect(payload.rows).toHaveLength(1);
    expect(payload.sourceRevision).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});
