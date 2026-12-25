import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import { FlightLab } from "./FlightLab";

describe("planet-host arrival", () => {
  it("frames the host's rendered planetary extent rather than the whole wide triple", () => {
    const star = { definition: { id: "gaia-proxima-centauri" }, position: new Vector3(1000, 0, 0) };
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      getRuntimeStellarSubsystem: () => undefined,
      getRuntimeStellarSourceAddress: () => undefined,
      getRuntimeStellarSystem: () => undefined,
      getRuntimeSystemForObject: () => ({ id: "alpha-centauri" }),
      getRuntimeSystemPlanets: () => [
        { id: "planet-b", orbitCentreId: "gaia-proxima-centauri", semimajorAxisAu: 0.04848 },
        { id: "planet-d", orbitCentreId: "gaia-proxima-centauri", semimajorAxisAu: 0.02881 },
        { id: "unrelated-planet", orbitCentreId: "another-host", semimajorAxisAu: 10000 },
      ],
      cataloguedStellarSystems: new Map(),
      objectRuntimes: new Map(),
      stellarRuntimes: new Map([["gaia-proxima-centauri", star]]),
      exoplanetRuntimes: new Map([
        ["planet-b", { position: new Vector3(1008, 0, 0) }],
        ["planet-d", { position: new Vector3(1005, 0, 0) }],
      ]),
    }) as {
      getTargetArrivalDistance(id: string): number;
      getRuntimeSystemAnchorObjectId(id: string): string;
    };
    expect(lab.getTargetArrivalDistance("gaia-proxima-centauri")).toBe(28);
    expect(lab.getRuntimeSystemAnchorObjectId("alpha-centauri")).toBe("alpha-centauri-a");
  });
});
