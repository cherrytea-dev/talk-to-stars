import { describe, expect, it } from "vitest";
import { BLACK_HOLE_CATALOG } from "../cosmos/blackHoleCatalog";
import { EVENT_REPLAYS, findEventReplay } from "./eventReplay";
import { phenomenaForObject, relatedReplay } from "./eventDiscovery";

describe("phenomena across the atlas", () => {
  it("uses a single illustrative destination across cards without linking unrelated black holes", () => {
    const model = findEventReplay("tidal-encounter")!;
    expect(model.setting!.anchor).toBe("ngc-4945-black-hole");
    const targets = BLACK_HOLE_CATALOG.filter(({ id }) =>
      phenomenaForObject(id).some((x) => x.event === model),
    );
    expect(targets.map((x) => x.id).sort()).toEqual([
      "m32-black-hole",
      "ngc-4945-black-hole",
      "sagittarius-a-star",
    ]);
    for (const id of ["ungc-ngc4945", ...targets.map((x) => x.id)]) {
      const [entry] = phenomenaForObject(id);
      expect(entry.event).toBe(model);
      expect(entry.context[1]).toBe("Simulation · 1 million Suns");
    }
    for (const id of ["sagittarius-a", "mcconnachie-m32", "milky-way"])
      expect(phenomenaForObject(id)).toEqual([]);
  });
  it("keeps the illustrated observation distinct and links back to the same simulation", () => {
    for (const event of EVENT_REPLAYS) {
      const other = relatedReplay(event.id);
      if (event.id === "tidal-encounter") {
        expect(other?.id).toBe("at2019qiz");
        expect(other?.observation?.url).toContain("academic.oup.com");
      } else if (event.id !== "at2019qiz") expect(other).toBeUndefined();
      if (other) expect(relatedReplay(other.id)).toBe(event);
    }
  });
});
