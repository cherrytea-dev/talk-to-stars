import { describe, expect, it } from "vitest";

import { getDocumentTitle, getFaviconHref } from "./browserIdentity";

describe("browser identity", () => {
  it("uses the Lab icon only for the visual laboratory", () => {
    expect(getFaviconHref("/lab/visuals")).toBe("/favicon-lab.svg");
    expect(getDocumentTitle("/lab/visuals")).toBe("Visual Lab · Talk to Stars");
  });

  it("uses the Lab identity for the L9 cosmic-web route", () => {
    expect(getFaviconHref("/lab/cosmic-web")).toBe("/favicon-lab.svg");
    expect(getDocumentTitle("/lab/cosmic-web")).toBe("Visual Lab · Talk to Stars");
  });

  it("uses the Lab identity for the L10 cosmological-survey route", () => {
    expect(getFaviconHref("/lab/cosmological-survey")).toBe("/favicon-lab.svg");
    expect(getDocumentTitle("/lab/cosmological-survey")).toBe("Visual Lab · Talk to Stars");
  });

  it("includes the project name in the quasar lab title", () => {
    expect(getDocumentTitle("/lab/quasars")).toBe("Quasar fields · Talk to Stars");
  });

  it.each(["/", "/lab/solar", "/lab/flight"])("uses the Atlas icon for %s", (path) => {
    expect(getFaviconHref(path)).toBe("/favicon-atlas.svg");
    expect(getDocumentTitle(path)).toBe("Talk to Stars");
  });
});
