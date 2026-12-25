import { describe, expect, it } from "vitest";

import { createFlightUrl, readFlightSnapshot } from "./urlState";

describe("flight URL state", () => {
  it("only requests Object when sharing a card, even from a previous card link", () => {
    const view = readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=1&target=mars")!;
    const card = createFlightUrl({ ...view, showObjectDetails: true }, "https://example.test/");
    expect(readFlightSnapshot(new URL(card).search)).toMatchObject({
      selectedId: "mars",
      showObjectDetails: true,
    });
    const url = new URL(createFlightUrl(view, card));
    expect(url.searchParams.has("details")).toBe(false);
    expect(readFlightSnapshot(url.search)?.selectedId).toBe("mars");
  });

  it.each([1 / 24, 1 / 86400])("restores the exact slow playback preset %s", (timeRate) => {
    const url = createFlightUrl(
      {
        position: [1, 2, 3],
        quaternion: [0, 0, 0, 1],
        speed: 1,
        timeRate,
      },
      "https://example.test/lab/solar",
    );
    expect(readFlightSnapshot(new URL(url).search)?.timeRate).toBe(timeRate);
  });
  it("shares a scenario using the common date and rate, and opens historical links paused", () => {
    const source = {
      position: [1, 2, 3] as [number, number, number],
      quaternion: [0, 0, 0, 1] as [number, number, number, number],
      speed: 5,
      selectedId: "crab-nebula",
      scenarioId: "crab-nebula" as const,
      simulationTime: "1535-02-03T00:00:00.000Z",
      timePaused: false,
      timeRate: 1000,
    };
    const url = createFlightUrl(source, "https://example.test/lab/solar?crabYear=1300");
    expect(new URL(url).searchParams.has("crabYear")).toBe(false);
    expect(readFlightSnapshot(new URL(url).search)).toMatchObject({
      scenarioId: "crab-nebula",
      simulationTime: source.simulationTime,
      timePaused: true,
    });
    const reference = createFlightUrl({ ...source, scenarioId: undefined }, url);
    expect(new URL(reference).searchParams.has("scenario")).toBe(false);
    for (const invalid of ["NaN", "Infinity", "", "text"])
      expect(
        readFlightSnapshot(`?p=1,2,3&q=0,0,0,1&s=5&crabYear=${invalid}`)?.scenarioId,
      ).toBeUndefined();
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=5&crabYear=1535")).toMatchObject({
      scenarioId: "crab-nebula",
      simulationTime: "1535-01-01T00:00:00.000Z",
    });
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=5&crabYear=2026")?.simulationTime).toBe(
      "2016-11-26T00:00:00.000Z",
    );
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=5&crabYear=1000")?.simulationTime).toBe(
      "1054-07-04T00:00:00.000Z",
    );
  });
  it("preserves sub-horizon camera offsets at interstellar and extragalactic coordinates", () => {
    for (const position of [
      [Number("-14531425231.123456"), 12345678901.00004, 73512345678.0012],
      [12531425231123.457, -23456789012345.67, -73512345678.0012],
    ] as [number, number, number][]) {
      const quaternion: [number, number, number, number] = [
        0, 0.1234567890123456, 0, 0.992349948020145,
      ];
      const url = createFlightUrl(
        { position, quaternion, speed: 1, selectedId: "cygnus-x-1" },
        "https://example.test/lab/solar",
      );
      const parsed = readFlightSnapshot(new URL(url).search)!;
      expect(parsed.position).toEqual(position);
      expect(parsed.quaternion).toEqual(quaternion);
    }
  });
  it("redirects the duplicate Sagittarius UNGC identity to the canonical Local Group galaxy", () => {
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=5&target=ungc-sag-dsph")?.selectedId).toBe(
      "mcconnachie-sagittarius-dsph",
    );
  });
  it("round-trips a valid snapshot", () => {
    const source = {
      position: [12.5, -3, 9_000] as [number, number, number],
      quaternion: [0, 0.2, 0, 0.9799] as [number, number, number, number],
      speed: 48,
      selectedId: "neptune",
      scaleMode: "true" as const,
      simulationTime: "2026-01-01T00:00:00.000Z",
      timePaused: false,
      timeRate: 365,
      hostChain: {
        superclusterBasinId: "laniakea",
        clusterScaleId: "nearby-cluster-volume",
        galaxyGroupId: "local-group",
        galaxyId: "milky-way",
        stellarNeighbourhoodId: "solar-neighbourhood",
        stellarSystemId: "gaia-trappist-1",
      },
      hostId: undefined,
      materializedSourceId: "2635476908753563008",
      materializedDr4SourceId: "2635476908753563264",
      materializedStarData: [346.626375, -5.043461, 80.45, 0.12, 15.6451, 4.2, 2566] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ],
      observableUniverse: {
        revealProgress: 0.84,
        radialMode: "lookback-time" as const,
        temperatureField: "observed" as const,
        pointScale: 1.2,
      },
    };
    const url = createFlightUrl(source, "https://example.test/lab/flight");
    const parsed = readFlightSnapshot(new URL(url).search);

    expect(parsed).toEqual(source);
  });

  it("clamps and defaults an L11 snapshot without accepting unknown modes", () => {
    const parsed = readFlightSnapshot(
      "?p=1,2,3&q=0,0,0,1&s=5&l11=2&l11radial=bad&l11cmb=bad&l11points=20",
    );

    expect(parsed?.observableUniverse).toEqual({
      revealProgress: 1,
      radialMode: "lookback-time",
      temperatureField: "observed",
      pointScale: 2.5,
    });
  });

  it.each(["0", "1", "unknown"])("ignores retired L11 guide flags (%s)", (flag) => {
    const search = `?p=1,2,3&q=0,0,0,1&s=5&l11=1&l11history=${flag}&l11horizon=${flag}`;
    const parsed = readFlightSnapshot(search)!;
    expect(parsed.observableUniverse).not.toHaveProperty("cosmicHistoryVisible");
    expect(parsed.observableUniverse).not.toHaveProperty("horizonVisible");
    const shared = new URL(createFlightUrl(parsed, `https://example.test/lab/solar${search}`));
    expect(shared.searchParams.has("l11history")).toBe(false);
    expect(shared.searchParams.has("l11horizon")).toBe(false);
    expect(readFlightSnapshot(shared.search)?.observableUniverse).toEqual(parsed.observableUniverse);
  });

  it("defaults old links to overview scale", () => {
    const parsed = readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=5&target=earth");

    expect(parsed?.scaleMode).toBe("overview");
    expect(parsed?.timePaused).toBe(true);
  });

  it("migrates a legacy single host into the complete hierarchy", () => {
    const parsed = readFlightSnapshot(
      "?p=1,2,3&q=0,0,0,1&s=5&target=trappist-1-e&host=gaia-trappist-1",
    );

    expect(parsed?.hostChain).toEqual({
      superclusterBasinId: "laniakea",
      clusterScaleId: "nearby-cluster-volume",
      galaxyGroupId: "local-group",
      galaxyId: "milky-way",
      stellarNeighbourhoodId: "solar-neighbourhood",
      stellarSystemId: "gaia-trappist-1",
    });
    expect(parsed?.hostId).toBe("gaia-trappist-1");
  });

  it("rejects incomplete or unsafe state", () => {
    expect(readFlightSnapshot("?p=1,2&q=0,0,0,1&s=5")).toBeNull();
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=-2")).toBeNull();
    const parsed = readFlightSnapshot(
      "?p=1,2,3&q=0,0,0,1&s=5&host=../../earth&source=not-a-source",
    );
    expect(parsed?.hostId).toBeUndefined();
    expect(parsed?.hostChain).toBeUndefined();
    expect(parsed?.materializedSourceId).toBeUndefined();
  });
});

it("round-trips an explicit camera field of view and accepts old links", () => {
  const snapshot = { position: [1, 2, 3], quaternion: [0, 0, 0, 1], speed: 10 } as const;
  const url = createFlightUrl({
    ...snapshot,
    position: [...snapshot.position],
    quaternion: [...snapshot.quaternion],
    fieldOfView: 62.5,
  }, "https://example.test/lab/solar");
  expect(readFlightSnapshot(new URL(url).search)?.fieldOfView).toBe(62.5);
  for (const search of ["", "&fov=0", "&fov=180", "&fov=bogus"]) {
    expect(readFlightSnapshot("?p=1,2,3&q=0,0,0,1&s=10" + search)?.fieldOfView).toBeUndefined();
  }
});

it("keeps a short Gaia Sky identifier and astrometry in a shared link", () => {
  const parsed = readFlightSnapshot(
    "?p=1,2,3&q=0,0,0,1&s=10&target=gaia-catalog-22449&source=22449&star=1,2,3,4,5,6,7",
  );
  expect(parsed).toMatchObject({
    selectedId: "gaia-catalog-22449",
    materializedSourceId: "22449",
    materializedStarData: [1, 2, 3, 4, 5, 6, 7],
  });
});
