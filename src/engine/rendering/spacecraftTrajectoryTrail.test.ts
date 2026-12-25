import { Color, InterleavedBufferAttribute, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { BEPICOLOMBO_ID } from "../../features/solar/bepiColomboMission";
import { SOLAR_OBJECTS_BY_ID } from "../../features/solar/solarCatalog";
import { SPACECRAFT_MISSION_EVENTS } from "../../features/solar/spacecraftMissionEvents";

import { calculatePlanetPositionById } from "../../features/solar/jplApproximate";
import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../features/atlas/atlasVisualPreferences";
import {
  getSpacecraftEphemerisCoverage,
  getSpacecraftMissionLaunch,
  getSpacecraftState,
  MISSION_REPLAY_SPACECRAFT_IDS,
} from "../../features/solar/spacecraftEphemeris";
import { DISPLAY_UNIT_KM } from "../../features/solar/solarUnits";
import {
  spacecraftTrailsAllowed,
  buildSpacecraftTrajectorySamples,
  buildSpacecraftEncounterTrailSamples,
  createSpacecraftTrajectoryTrail,
  createSpacecraftTrajectoryTrailGeometry,
} from "./spacecraftTrajectoryTrail";

describe("spacecraft GPU trajectory trail", () => {
  it("hides spacecraft trails during comet and impact replays, and restores them afterwards", () => {
    expect(spacecraftTrailsAllowed("comet")).toBe(false);
    expect(spacecraftTrailsAllowed("impact")).toBe(false);
    expect(spacecraftTrailsAllowed("mission")).toBe(true);
    expect(spacecraftTrailsAllowed(undefined)).toBe(true);
  });
  it("builds a chronological adaptive mission path", () => {
    const samples = buildSpacecraftTrajectorySamples("voyager-2");

    expect(samples.length).toBeGreaterThan(500);
    expect(samples[0].missionDay).toBeLessThan(0);
    for (let index = 1; index < samples.length; index += 1) {
      expect(samples[index].missionDay).toBeGreaterThan(samples[index - 1].missionDay);
      expect(samples[index].missionDay - samples[index - 1].missionDay).toBeLessThanOrEqual(30);
    }
  });

  it("bridges the Horizons missions from Earth at launch into their first JPL state", () => {
    for (const id of MISSION_REPLAY_SPACECRAFT_IDS.filter(
      (id) => getSpacecraftMissionLaunch(id).bridgeLaunchGap !== false,
    )) {
      const samples = buildSpacecraftTrajectorySamples(id);
      const launch = getSpacecraftMissionLaunch(id);
      const coverage = getSpacecraftEphemerisCoverage(id);
      const earthAtLaunch = calculatePlanetPositionById("earth", new Date(launch.timeMs))!;
      const expectedLaunchPosition = rendererPosition(earthAtLaunch);
      const firstKnownState = getSpacecraftState(id, coverage.startTimeMs)!;
      const expectedFirstKnownPosition = rendererPosition(firstKnownState.positionKm);
      const firstKnownSample = samples.find((sample) => Math.abs(sample.missionDay) < 1e-10);
      const bridgeSamples = samples.filter((sample) => sample.missionDay <= 0);
      const bridgeLength = bridgeSamples
        .slice(1)
        .reduce(
          (total, sample, index) =>
            total + sample.position.distanceTo(bridgeSamples[index].position),
          0,
        );
      const bridgeChord = bridgeSamples[0].position.distanceTo(bridgeSamples.at(-1)!.position);

      expect(samples[0].missionDay).toBeCloseTo(
        (launch.timeMs - coverage.startTimeMs) / 86_400_000,
        10,
      );
      expect(samples[0].position.distanceTo(expectedLaunchPosition)).toBeLessThan(1e-10);
      expect(firstKnownSample?.position.distanceTo(expectedFirstKnownPosition)).toBeLessThan(1e-10);
      expect(bridgeLength).toBeLessThan(bridgeChord * 1.1);
    }
  });

  it("starts BepiColombo at the first SPICE sample and resolves all nine flybys", () => {
    const { startTimeMs } = getSpacecraftEphemerisCoverage(BEPICOLOMBO_ID);
    const launch = getSpacecraftMissionLaunch(BEPICOLOMBO_ID);
    expect(startTimeMs - launch.timeMs).toBeCloseTo(26.859 * 60_000, -3);
    expect(getSpacecraftState(BEPICOLOMBO_ID, launch.timeMs)).toBeNull();
    const samples = buildSpacecraftTrajectorySamples(BEPICOLOMBO_ID);
    expect(samples[0].missionDay).toBe(0);

    const flybys = SPACECRAFT_MISSION_EVENTS.filter(
      (event) => event.actorId === BEPICOLOMBO_ID && event.label.includes("flyby"),
    );
    expect(flybys.map(({ targetId }) => targetId)).toEqual([
      "earth",
      "venus",
      "venus",
      "mercury",
      "mercury",
      "mercury",
      "mercury",
      "mercury",
      "mercury",
    ]);
    for (const event of flybys) {
      const target = SOLAR_OBJECTS_BY_ID.get(event.targetId!)!;
      const minuteMs = 60_000;
      const [before, closest, after] = buildSpacecraftEncounterTrailSamples(
        BEPICOLOMBO_ID,
        target.id,
        event.timeMs - minuteMs,
        event.timeMs + minuteMs,
        minuteMs,
      );
      expect(closest.position.length()).toBeGreaterThan(target.physicalRadiusKm / DISPLAY_UNIT_KM);
      expect(closest.overviewPosition!.length()).toBeGreaterThan(target.overviewRadius);
      expect(closest.position.length()).toBeLessThan(before.position.length());
      expect(closest.position.length()).toBeLessThan(after.position.length());
    }
  });

  it("stores a readable overview orbit for Earth-orbiting observatories", () => {
    const samples = buildSpacecraftTrajectorySamples("iss");
    const physicalRadius = samples[0].position.length();
    const overviewRadius = samples[0].overviewPosition!.length();

    expect(samples.length).toBeGreaterThan(4_000);
    expect(samples.every((sample) => sample.overviewPosition)).toBe(true);
    expect(
      Math.max(
        ...samples.slice(1).map((sample, index) => sample.missionDay - samples[index].missionDay),
      ),
    ).toBeLessThanOrEqual(5 / (24 * 60));
    expect(physicalRadius).toBeGreaterThan(0.006);
    expect(physicalRadius).toBeLessThan(0.008);
    expect(overviewRadius / physicalRadius).toBeCloseTo(32, 10);

    const geometry = createSpacecraftTrajectoryTrailGeometry(samples.slice(0, 3));
    expect(geometry.getAttribute("trailSegmentStartOverview").count).toBe(12);
    expect(geometry.getAttribute("trailSegmentEndOverview").count).toBe(12);
  });

  it("encodes immutable segment endpoints for GPU clipping", () => {
    const geometry = createSpacecraftTrajectoryTrailGeometry([
      { missionDay: 0, position: new Vector3(0, 0, 0) },
      { missionDay: 10, position: new Vector3(1, 2, 3) },
      { missionDay: 20, position: new Vector3(4, 5, 6) },
    ]);

    expect(geometry.getAttribute("position").count).toBe(12);
    expect(geometry.getAttribute("trailSegmentStart").count).toBe(12);
    expect(geometry.getAttribute("trailSegmentEndDay").getX(11)).toBe(20);
    expect(geometry.getAttribute("trailSegmentStart").getZ(6)).toBe(3);
    expect(geometry.getAttribute("trailSegmentEnd").getY(6)).toBe(5);
    const buffers = Object.values(geometry.attributes).map((attribute) => {
      expect(attribute).toBeInstanceOf(InterleavedBufferAttribute);
      return (attribute as InterleavedBufferAttribute).data;
    });
    expect(new Set(buffers).size).toBe(1);
  });

  it("counts the shared GPU upload once rather than once per attribute", () => {
    const trail = createSpacecraftTrajectoryTrail(
      "voyager-1",
      new Color("white"),
      DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
      0.00002,
    );
    const position = trail.mesh.geometry.getAttribute("position") as InterleavedBufferAttribute;
    expect(trail.uploadedBytes).toBe(position.data.array.byteLength);
    trail.mesh.geometry.dispose();
    trail.mesh.material.dispose();
  });
});

function rendererPosition(positionKm: readonly number[]) {
  return new Vector3(positionKm[0], positionKm[2], -positionKm[1]).divideScalar(DISPLAY_UNIT_KM);
}
