import { describe, expect, it } from "vitest";

import {
  createAtlasReturnHref,
  createKotikaLandingHref,
  KOTIKA_LANDING_PATH,
} from "./kotikaLandingRoute";

describe("Kotika landing route", () => {
  it("keeps the Atlas snapshot query when entering and leaving the isolated easter egg", () => {
    const search = "?target=kotika&scale=overview";

    expect(createKotikaLandingHref(search)).toBe(`${KOTIKA_LANDING_PATH}${search}`);
    expect(createAtlasReturnHref(search)).toBe(`/lab/solar${search}`);
  });

  it("builds clean direct links without a query", () => {
    expect(createKotikaLandingHref()).toBe(KOTIKA_LANDING_PATH);
    expect(createAtlasReturnHref()).toBe("/lab/solar");
  });
});
