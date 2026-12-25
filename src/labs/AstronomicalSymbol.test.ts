import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AstronomicalSymbol } from "./AstronomicalSymbol";

it("keeps a named and sourced vector fallback for each admitted astronomical symbol", () => {
  for (const name of ["Sun", "Moon", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn"]) {
    const html = renderToStaticMarkup(
      createElement(AstronomicalSymbol, { name, objectId: name.toLowerCase() }),
    );
    expect(html).toContain(`Astronomical symbol for ${name} (NASA)`);
    expect(html).toContain("<svg");
    expect(html).toContain("https://science.nasa.gov/resource/solar-system-symbols/");
  }
  expect(
    renderToStaticMarkup(createElement(AstronomicalSymbol, { name: "Titan", objectId: "titan" })),
  ).toBe("");
});
