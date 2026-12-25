import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";

import { getSpacecraftMissionEvents } from "../../features/solar/spacecraftMissionEvents";
import {
  getFormationFollowView,
  getFormationFinaleFraming,
  getReplayEventView,
  getReplayStartView,
  getReplayCloseupWeight,
  getSolarReplayFraming,
} from "./replayCamera";

const NORTH = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, -1);

describe("replay camera", () => {
  it("keeps a nearby camera attached to the remnant throughout the orbital handoff", () => {
    const direction = new Vector3(0, 0.985, 0.17).normalize();
    const camera = new PerspectiveCamera(65, 1.5, 0.01, 1000);
    let distance = 1.5;
    for (const target of [
      new Vector3(3, 0, 2),
      new Vector3(60, -3, 50),
      new Vector3(119, -7, -39),
    ]) {
      const view = getFormationFollowView(target, direction, 0.6, distance, 0.7, 1 / 30);
      expect(view.distance).toBeLessThan(distance);
      expect(view.distance).toBeGreaterThanOrEqual(0.7);
      distance = view.distance;
      camera.position.copy(view.position);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const screen = target.clone().project(camera);
      expect(screen.x).toBeCloseTo(0, 9);
      expect(screen.y).toBeCloseTo(0, 9);
    }
  });

  it("widens before panning and ends with the Sun and both planets framed", () => {
    const sun = new Vector3(1, 0, 3);
    const venus = new Vector3(-85, 0, -40);
    const mercury = new Vector3(48, 0, 20);
    const finalFocus = new Vector3(-18.5, 0, -10);
    for (const encounter of [new Vector3(34, 0, -50), new Vector3(-86, 0, 25)]) {
      const start = getFormationFinaleFraming(encounter, 1, sun, venus, mercury, 0.89);
      expect(start).toEqual({ focus: encounter, extent: 1 });
      const widening = getFormationFinaleFraming(encounter, 1, sun, venus, mercury, 0.9);
      expect(widening.extent).toBeGreaterThan(1);
      expect(widening.focus.distanceTo(encounter)).toBeLessThanOrEqual(widening.extent);
      const ending = getFormationFinaleFraming(encounter, 1, sun, venus, mercury, 1);
      expect(ending.focus).toEqual(finalFocus);
      for (const body of [sun, venus, mercury]) expect(body.distanceTo(ending.focus)).toBeLessThan(ending.extent);
      expect(ending.extent).toBeLessThan(100);
    }
  });

  it("starts above, behind and to the side of the spacecraft", () => {
    const view = getReplayStartView({
      actorPosition: new Vector3(),
      actorForward: FORWARD,
      celestialNorth: NORTH,
      distance: 10,
    });

    expect(view.position.y).toBeGreaterThan(0);
    expect(view.position.z).toBeGreaterThan(0);
    expect(Math.abs(view.position.x)).toBeGreaterThan(0);
    expect(view.lookAt.z).toBeLessThan(0);
    expect(view.lookAt.length()).toBeLessThan(3);
  });

  it("centres an actor-target encounter and leaves an elevated view", () => {
    const actor = new Vector3(10, 0, 0);
    const target = new Vector3(0, 0, 0);
    const view = getReplayEventView({
      actorPosition: actor,
      actorForward: FORWARD,
      celestialNorth: NORTH,
      targetPosition: target,
      verticalFovDegrees: 50,
      elevationDegrees: 50,
      sideDegrees: 15,
      padding: 1.35,
      minimumDistance: 1,
    });

    expect(view.lookAt.x).toBe(5);
    expect(view.position.y).toBeGreaterThan(0);
    expect(view.position.distanceTo(view.lookAt)).toBeGreaterThan(5);
  });

  it("approaches for the separation and returns to the fixed overview afterward", () => {
    const event = getSpacecraftMissionEvents("bepicolombo").find(
      ({ marker }) => marker === "separation",
    )!;
    const day = 86_400_000;
    expect(getReplayCloseupWeight(event, event.timeMs - 2 * day)).toBe(0);
    expect(getReplayCloseupWeight(event, event.timeMs - day)).toBeGreaterThan(0);
    expect(getReplayCloseupWeight(event, event.timeMs)).toBe(1);
    expect(getReplayCloseupWeight(event, event.timeMs + 30 * 60_000)).toBe(1);
    expect(getReplayCloseupWeight(event, event.timeMs + day)).toBeGreaterThan(0);
    expect(getReplayCloseupWeight(event, event.timeMs + 2 * day)).toBe(0);
  });

  it.each([1.7, 0.65])(
    "fits the fixed ecliptic overview independently of the actor at aspect %s",
    (aspect) => {
      const actorPosition = new Vector3(150, 0, 0);
      const framing = {
        actorPosition,
        direction: new Vector3(0.7, 0.63, 0.4).normalize(),
        orbitRadius: 180,
        verticalFovDegrees: 95,
        aspect,
        closeDistance: 0.32,
        closeWeight: 0,
      };
      const overview = getSolarReplayFraming(framing);
      expect(
        getSolarReplayFraming({ ...framing, actorPosition: new Vector3(-50, 0, 120) }),
      ).toEqual(overview);
      expect(overview.lookAt.length()).toBe(0);
      const launch = getSolarReplayFraming({ ...framing, closeWeight: 1 });
      expect(launch.lookAt.distanceTo(actorPosition)).toBeCloseTo(0);
      expect(launch.distance).toBeCloseTo(0.32);

      const camera = new PerspectiveCamera(framing.verticalFovDegrees, aspect, 0.1, 2000);
      camera.position.copy(framing.direction).multiplyScalar(overview.distance);
      camera.lookAt(overview.lookAt);
      camera.updateMatrixWorld();
      for (let angle = 0; angle < 2 * Math.PI; angle += 0.05) {
        const point = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(
          framing.orbitRadius,
        );
        point.project(camera);
        expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThanOrEqual(1.00001);
      }
    },
  );
});
