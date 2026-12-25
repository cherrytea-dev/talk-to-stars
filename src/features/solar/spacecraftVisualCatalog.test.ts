import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

import { BEPICOLOMBO_ID, BEPICOLOMBO_MTM_SEPARATION_TIME_MS } from "./bepiColomboMission";
import { SPACECRAFT_IDS } from "./spacecraftEphemeris";
import { SPACECRAFT_MODEL_PROFILES } from "./spacecraftVisualCatalog";

describe("spacecraft visual catalog", () => {
  it("maps every tracked spacecraft to a credited local model", () => {
    for (const id of SPACECRAFT_IDS) {
      const profile = SPACECRAFT_MODEL_PROFILES[id];
      expect(profile.localUrl).toMatch(/^\/assets\/spacecraft\/.+\.glb$/);
      expect(profile.sourceUrl).toMatch(/^https:\/\/(science\.nasa\.gov|www\.esa\.int)\//);
      expect(profile.author.length).toBeGreaterThan(0);
      expect(profile.modelAntennaAxis).toHaveLength(3);
      expect(profile.modelReferenceAxis).toHaveLength(3);
      const dot = profile.modelAntennaAxis.reduce(
        (sum, component, index) => sum + component * profile.modelReferenceAxis[index],
        0,
      );
      expect(dot).toBe(0);
    }
  });

  it("keeps the orbiters and sunshield independent of the detachable transfer module", () => {
    const { localUrl, separablePart } = SPACECRAFT_MODEL_PROFILES[BEPICOLOMBO_ID];
    expect(separablePart?.separationTimeMs).toBe(BEPICOLOMBO_MTM_SEPARATION_TIME_MS);
    const glb = readFileSync(new URL(`../../../public${localUrl}`, import.meta.url));
    const json = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    const stack = json.nodes.find((node: { name: string }) => node.name === "BepiColombo");
    const children = stack.children.map((index: number) => json.nodes[index].name);
    expect(children).toEqual([
      separablePart?.nodeName,
      "MercuryPlanetaryOrbiter",
      "MioSunshieldAndInterface",
      "Mio",
    ]);
  });

  it("uses the dish opening rather than the back of the shared Pioneer model", () => {
    expect(SPACECRAFT_MODEL_PROFILES["pioneer-10"].modelAntennaAxis).toEqual([0, 0, -1]);
    expect(SPACECRAFT_MODEL_PROFILES["pioneer-11"].modelAntennaAxis).toEqual([0, 0, -1]);
  });
});
