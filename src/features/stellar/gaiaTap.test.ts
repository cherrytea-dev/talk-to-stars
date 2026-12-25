import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";

import { gaiaSource, parseGaiaSources } from "../../../tools/gaiaSource";

const header =
  "source_id,designation,ra,dec,parallax,parallax_error,phot_g_mean_mag,bp_rp,teff_gspphot";

describe("Gaia source lookup CSV", () => {
  it("preserves a 64-bit source identifier as text", () => {
    const [source] = parseGaiaSources(`${header}\n1234567890123456789,Alpha,1,2,3,,4,5,`);
    expect(source.sourceId).toBe("1234567890123456789");
    expect(source.parallaxMas).toBe(3);
  });

  it("distinguishes an empty catalogue result from an unexpected HTML page", () => {
    expect(parseGaiaSources(`${header}\n`)).toEqual([]);
    expect(() => parseGaiaSources("<html>\n<html lang=en>")).toThrow();
  });
});

describe("Gaia HTTP function", () => {
  async function invoke(url: string, method = "GET") {
    const response = { writeHead: vi.fn(), end: vi.fn(), setHeader: vi.fn() };
    await gaiaSource({ url, method } as IncomingMessage, response as unknown as ServerResponse);
    return response;
  }

  it("only sends numeric source lookups to TAP", async () => {
    expect((await invoke("/api/ai/status")).writeHead.mock.calls[0][0]).toBe(404);
    expect((await invoke("/api/gaia/source/foo/1234567890")).writeHead.mock.calls[0][0]).toBe(400);
    expect((await invoke("/api/gaia/source/1234567890", "POST")).writeHead.mock.calls[0][0]).toBe(
      405,
    );
  });

  it("returns the catalogue row from a working mirror and caches it by source ID", async () => {
    const id = "1234567890123456789";
    const lookup = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response(`${header}\n${id},Alpha,1,2,3,,4,5,`));
    try {
      const path = `/api/gaia/source/${id}`;
      const first = await invoke(path);
      expect(first.writeHead.mock.calls[0][0]).toBe(200);
      expect(JSON.parse(first.end.mock.calls[0][0])).toMatchObject({
        sourceId: id,
        parallaxMas: 3,
      });
      const cached = await invoke(path);
      expect(cached.writeHead.mock.calls[0][1]["x-atlas-cache"]).toBe("hit");
      expect(lookup).toHaveBeenCalledTimes(2);
    } finally {
      lookup.mockRestore();
    }
  });
});
