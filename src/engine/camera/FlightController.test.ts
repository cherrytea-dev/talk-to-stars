import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";

import {
  getObservableUniverseWheelTravelScale,
  L11_BONUS_ENTRY_DISTANCE_MPC,
  OBSERVABLE_UNIVERSE_BLEND_START_MPC,
} from "../../features/cosmology/observableUniverseTransition";

import { FlightController } from "./FlightController";
import { limitTravelAtSphere, speedForPreset } from "./flightMath";

interface TemporaryCameraModeControls {
  beginTemporaryCameraMode(): void;
}

function createCanvas() {
  const capturedPointers = new Set<number>();
  return Object.assign(new EventTarget(), {
    clientHeight: 800,
    setPointerCapture(pointerId: number) {
      capturedPointers.add(pointerId);
    },
    hasPointerCapture(pointerId: number) {
      return capturedPointers.has(pointerId);
    },
    releasePointerCapture(pointerId: number) {
      capturedPointers.delete(pointerId);
    },
  }) as unknown as HTMLCanvasElement;
}

function pointerEvent(type: string, overrides: Record<string, unknown> = {}) {
  return Object.assign(new Event(type), {
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: 20,
    clientY: 30,
    movementX: 0,
    movementY: 0,
    pointerId: 1,
    pointerType: "mouse",
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...overrides,
  });
}

function beginTemporaryCameraMode(controller: FlightController) {
  (controller as unknown as TemporaryCameraModeControls).beginTemporaryCameraMode();
}

function travelWithKeys(codes: string[], distance: number | null, preset = 5) {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, distance ?? 100);
  const initialPosition = camera.position.clone();
  const canvas = new EventTarget() as unknown as HTMLCanvasElement;
  const controller = new FlightController(camera, canvas, {
    getDollyTarget: () => (distance === null ? null : new Vector3()),
  });
  controller.setSpeed(speedForPreset(preset));

  for (const code of codes) {
    window.dispatchEvent(
      Object.assign(new Event("keydown"), { code, repeat: false, shiftKey: false }),
    );
  }
  controller.update(0.05);
  for (const code of codes) {
    window.dispatchEvent(Object.assign(new Event("keyup"), { code, shiftKey: false }));
  }

  controller.dispose();
  return camera.position.sub(initialPosition);
}

describe("FlightController target tracking", () => {
  beforeEach(() => {
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", Object.assign(new EventTarget(), { pointerLockElement: null }));
    vi.stubGlobal("HTMLInputElement", class HTMLInputElement {});
    vi.stubGlobal("HTMLTextAreaElement", class HTMLTextAreaElement {});
    vi.stubGlobal("HTMLButtonElement", class HTMLButtonElement {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserves Space activation for focused camera buttons", () => {
    const camera = new PerspectiveCamera();
    const controller = new FlightController(camera, createCanvas(), {});
    const event = Object.assign(new Event("keydown", { cancelable: true }), {
      code: "Space",
      repeat: false,
    });
    Object.defineProperty(event, "target", { value: new HTMLButtonElement() });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(controller.getUserInteractionRevision()).toBe(0);
    controller.dispose();
  });

  it("keeps a moving fly-by target centred while Shift temporarily enables orbit", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(10, 0, 0);
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const target = new Vector3(0, 0, 0);
    const controller = new FlightController(camera, canvas, {
      getDollyTarget: () => target,
    });

    beginTemporaryCameraMode(controller);
    target.set(5, 0, 0);
    controller.updateOrbitTarget(target);

    expect(camera.position.x).toBeCloseTo(15, 12);
    expect(camera.position.y).toBeCloseTo(0, 12);
    expect(camera.position.z).toBeCloseTo(0, 12);
    controller.dispose();
  });

  it("smoothly turns toward the selected target when Shift enables temporary orbit", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(10, 0, 0);
    const initialQuaternion = camera.quaternion.clone();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const target = new Vector3(0, 0, 0);
    const controller = new FlightController(camera, canvas, {
      getDollyTarget: () => target,
    });

    window.dispatchEvent(
      Object.assign(new Event("keydown"), {
        code: "ShiftLeft",
        repeat: false,
        shiftKey: true,
      }),
    );

    expect(camera.quaternion.angleTo(initialQuaternion)).toBeLessThan(1e-12);

    controller.update(0.1);
    const partiallyTurnedQuaternion = camera.quaternion.clone();
    expect(partiallyTurnedQuaternion.angleTo(initialQuaternion)).toBeGreaterThan(0);

    for (let index = 0; index < 20; index += 1) controller.update(0.1);

    const renderedForward = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const expectedForward = target.clone().sub(camera.position).normalize();
    expect(renderedForward.dot(expectedForward)).toBeCloseTo(1, 10);
    expect(camera.position.toArray()).toEqual([10, 0, 0]);
    controller.dispose();
  });

  it("does not snap a temporary free camera to a moving permanent orbit target", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(10, 0, 0);
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);

    controller.enterOrbitMode(new Vector3(0, 0, 0));
    beginTemporaryCameraMode(controller);
    camera.position.set(12, 0, 0);
    controller.updateOrbitTarget(new Vector3(5, 0, 0));

    expect(camera.position.toArray()).toEqual([12, 0, 0]);
    controller.dispose();
  });

  it("records user camera movement so cinematic assistance can yield control", () => {
    const camera = new PerspectiveCamera();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);
    const event = Object.assign(new Event("keydown"), {
      code: "KeyW",
      repeat: false,
      shiftKey: false,
    });

    expect(controller.getUserInteractionRevision()).toBe(0);
    window.dispatchEvent(event);
    expect(controller.getUserInteractionRevision()).toBe(1);
    controller.dispose();
  });

  it.each(["KeyW", "KeyS", "KeyA", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])(
    "scales %s flight with target distance while keeping the same preset",
    (code) => {
      const travelAtDistance = (distance: number) => {
        const camera = new PerspectiveCamera();
        camera.position.set(0, 0, distance);
        const canvas = new EventTarget() as unknown as HTMLCanvasElement;
        const controller = new FlightController(camera, canvas, {
          getDollyTarget: () => new Vector3(),
        });
        controller.setSpeed(speedForPreset(5));

        window.dispatchEvent(
          Object.assign(new Event("keydown"), {
            code,
            repeat: false,
            shiftKey: false,
          }),
        );
        controller.update(0.05);
        window.dispatchEvent(Object.assign(new Event("keyup"), { code, shiftKey: false }));

        const travelled = camera.position.distanceTo(new Vector3(0, 0, distance));
        controller.dispose();
        return travelled;
      };

      expect(travelAtDistance(100_000) / travelAtDistance(100)).toBeCloseTo(1_000, 8);
    },
  );

  it.each([
    ["KeyW", -1],
    ["KeyS", 1],
    ["ArrowUp", -1],
    ["ArrowDown", 1],
  ] as const)("preserves the original %s speed even when strafing", (code, sign) => {
    const originalTravel = 0.5564496774123883;
    expect(travelWithKeys([code], 100).z).toBeCloseTo(sign * originalTravel, 10);
    expect(travelWithKeys([code, "KeyD"], 100).z).toBeCloseTo(sign * originalTravel, 10);
    expect(travelWithKeys([code, "KeyA"], 100).z).toBeCloseTo(sign * originalTravel, 10);
  });

  it.each(["KeyA", "KeyD", "ArrowLeft", "ArrowRight"])(
    "matches %s to forward speed across scene scales and speed presets",
    (code) => {
      for (const distance of [null, 1e-6, 0.001, 1, 100, 100_000, 1e9, 1e12]) {
        for (const preset of [1, 5, 9]) {
          const forwardTravel = travelWithKeys(["KeyW"], distance, preset).length();
          const backwardTravel = travelWithKeys(["KeyS"], distance, preset).length();
          const lateralTravel = travelWithKeys([code], distance, preset);
          expect(forwardTravel).toBeGreaterThan(0);
          expect(lateralTravel.length() / forwardTravel).toBeCloseTo(1, 8);
          expect(lateralTravel.length() / backwardTravel).toBeCloseTo(1, 8);
          expect(lateralTravel.z).toBe(0);
          expect(Math.sign(lateralTravel.x)).toBe(code === "KeyA" || code === "ArrowLeft" ? -1 : 1);
        }
      }
    },
  );

  it.each(["Space", "KeyC"])("preserves the original absolute %s speed", (code) => {
    const originalAbsoluteTravel = travelWithKeys(["KeyW"], null).length();
    expect(travelWithKeys([code], 100).length()).toBeCloseTo(originalAbsoluteTravel, 8);
  });

  it.each(["flight", "orbit", "temporary orbit"] as const)(
    "stops repeated inward wheel steps at the surface and reverses immediately in %s",
    (mode) => {
      vi.stubGlobal("WheelEvent", { DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
      const camera = new PerspectiveCamera();
      camera.position.z = 5;
      const canvas = createCanvas();
      const centre = new Vector3();
      const controller = new FlightController(camera, canvas, {
        getDollyTarget: () => centre,
        constrainTravel(start, end) {
          const direction = end.clone().sub(start);
          const distance = direction.length();
          const allowed = limitTravelAtSphere(start, direction.normalize(), distance, centre, 1.03);
          if (allowed >= distance) return false;
          end.copy(start).addScaledVector(direction, allowed);
          return true;
        },
      });
      if (mode === "orbit") controller.enterOrbitMode(centre);
      if (mode === "temporary orbit") beginTemporaryCameraMode(controller);
      const wheel = (deltaY: number) => canvas.dispatchEvent(
        Object.assign(new Event("wheel", { cancelable: true }), { deltaY, deltaMode: 0 }),
      );
      for (let i = 0; i < 10; i++) wheel(-600);
      controller.update(0.05);
      expect(camera.position.z).toBeCloseTo(1.03, 12);
      wheel(100);
      expect(camera.position.z).toBeGreaterThan(1.03);
      controller.dispose();
    },
  );

  it("lets the active scene slow wheel travel without changing its target", () => {
    vi.stubGlobal("WheelEvent", { DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
    const travelWithScale = (travelScale: number) => {
      const camera = new PerspectiveCamera();
      camera.position.set(0, 0, 100);
      const canvas = createCanvas();
      const controller = new FlightController(camera, canvas, {
        getDollyTarget: () => new Vector3(),
        getWheelTravelScale: () => travelScale,
      });
      canvas.dispatchEvent(
        Object.assign(new Event("wheel", { cancelable: true }), {
          deltaY: -100,
          deltaMode: 0,
        }),
      );
      const travelled = 100 - camera.position.z;
      controller.dispose();
      return travelled;
    };

    expect(travelWithScale(0.4)).toBeCloseTo(travelWithScale(1) * 0.4, 10);
    expect(travelWithScale(0.005)).toBeCloseTo(travelWithScale(1) * 0.005, 10);
  });

  it("keeps inward wheel travel converging after a cosmic-scale view misses the target", () => {
    vi.stubGlobal("WheelEvent", { DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
    const camera = new PerspectiveCamera();
    camera.position.set(1000, 0, 1000);
    const canvas = createCanvas();
    const controller = new FlightController(camera, canvas, {
      getDollyTarget: () => new Vector3(),
      shouldGuideInwardWheel: () => camera.position.length() >= 100,
    });
    let previousDistance = camera.position.length();
    for (let step = 0; step < 20; step += 1) {
      canvas.dispatchEvent(
        Object.assign(new Event("wheel", { cancelable: true }), { deltaY: -600, deltaMode: 0 }),
      );
      expect(camera.position.length()).toBeLessThan(previousDistance);
      previousDistance = camera.position.length();
    }
    expect(previousDistance).toBeLessThan(0.001);
    controller.dispose();
  });

  it.each([
    { start: OBSERVABLE_UNIVERSE_BLEND_START_MPC, minimumSteps: 25, maximumSteps: 60 },
    { start: L11_BONUS_ENTRY_DISTANCE_MPC * 0.99, minimumSteps: 8, maximumSteps: 30 },
  ])(
    "requires deliberate but finite wheel input from $start to cross L11",
    ({ start, minimumSteps, maximumSteps }) => {
      vi.stubGlobal("WheelEvent", { DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
      const camera = new PerspectiveCamera();
      camera.position.set(0, 0, start);
      const canvas = createCanvas();
      const controller = new FlightController(camera, canvas, {
        getDollyTarget: () => new Vector3(),
        getWheelTravelScale: () => getObservableUniverseWheelTravelScale(camera.position.length()),
      });
      let wheelSteps = 0;
      while (camera.position.length() < L11_BONUS_ENTRY_DISTANCE_MPC && wheelSteps < maximumSteps) {
        canvas.dispatchEvent(
          Object.assign(new Event("wheel", { cancelable: true }), { deltaY: 100, deltaMode: 0 }),
        );
        wheelSteps += 1;
      }
      expect(wheelSteps).toBeGreaterThanOrEqual(minimumSteps);
      expect(wheelSteps).toBeLessThan(maximumSteps);
      expect(camera.position.length()).toBeGreaterThanOrEqual(L11_BONUS_ENTRY_DISTANCE_MPC);
      controller.dispose();
    },
  );

  it.each(["KeyQ", "BracketLeft"])(
    "rolls counterclockwise around the view axis with %s",
    (code) => {
      const camera = new PerspectiveCamera();
      const canvas = new EventTarget() as unknown as HTMLCanvasElement;
      const controller = new FlightController(camera, canvas);
      const forwardBefore = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);

      window.dispatchEvent(
        Object.assign(new Event("keydown"), { code, repeat: false, shiftKey: false }),
      );
      controller.update(0.05);
      window.dispatchEvent(Object.assign(new Event("keyup"), { code, shiftKey: false }));

      const forwardAfter = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const upAfter = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      expect(forwardAfter.distanceTo(forwardBefore)).toBeLessThan(1e-10);
      expect(upAfter.x).toBeGreaterThan(0);
      controller.dispose();
    },
  );

  it.each(["KeyE", "BracketRight"])("rolls clockwise around the view axis with %s", (code) => {
    const camera = new PerspectiveCamera();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);

    window.dispatchEvent(
      Object.assign(new Event("keydown"), { code, repeat: false, shiftKey: false }),
    );
    controller.update(0.05);
    window.dispatchEvent(Object.assign(new Event("keyup"), { code, shiftKey: false }));

    const upAfter = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    expect(upAfter.x).toBeLessThan(0);
    expect(camera.position.toArray()).toEqual([0, 0, 0]);
    controller.dispose();
  });

  it("flies to an exact cinematic pose before returning camera control", () => {
    const camera = new PerspectiveCamera();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);
    const position = new Vector3(4, 3, 2);
    const lookTarget = new Vector3(-1, 0.5, -2);

    controller.flyToPose(position, lookTarget);
    expect(controller.mode).toBe("fly-to");
    for (let index = 0; index < 30; index += 1) controller.update(0.25);

    const renderedForward = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const expectedForward = lookTarget.clone().sub(position).normalize();
    expect(camera.position.distanceTo(position)).toBeLessThan(1e-10);
    expect(renderedForward.dot(expectedForward)).toBeCloseTo(1, 10);
    expect(controller.mode).toBe("flight");
    controller.dispose();
  });

  it("uses logarithmic target distance for cross-scale Fly to travel", () => {
    const camera = new PerspectiveCamera();
    camera.position.set(1_000_000, 0, 0);
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);

    controller.flyTo(new Vector3(), 1);
    controller.update(2.7);

    expect(camera.position.length()).toBeCloseTo(1_000, -1);
    expect(camera.position.x).toBeGreaterThan(0);
    controller.dispose();
  });

  it("retains a moon-sized arrival offset when the origin moves in from another galaxy", () => {
    const camera = new PerspectiveCamera();
    const controller = new FlightController(camera, createCanvas());
    const farOrigin = new Vector3(4e13, 0, 0);
    const moon = new Vector3(12253.68524942, -163.4, 5539.1);
    const destination = moon.clone().sub(farOrigin);
    controller.flyTo(destination, 0.0342452);
    controller.rebase(farOrigin.clone().negate(), moon);
    controller.update(6);
    expect(camera.position.distanceTo(moon)).toBeCloseTo(0.0342452, 10);
    controller.dispose();
  });

  it.each([2,4e13])("skips an active flight from %s to the same orbit",distance=>{
    const camera=new PerspectiveCamera();
    const controller=new FlightController(camera,createCanvas());
    camera.position.set(distance,0,0);
    controller.flyTo(new Vector3(),1,"orbit");
    controller.update(.01);
    expect(controller.mode).toBe("fly-to");
    controller.finishFlyTo();
    expect(controller.mode).toBe("orbit");
    expect(camera.position.length()).toBeCloseTo(1);
    controller.dispose();
  });

  it("keeps automatic travel on wall-clock time when rendering stalls", () => {
    const camera = new PerspectiveCamera();
    const canvas = new EventTarget() as unknown as HTMLCanvasElement;
    const controller = new FlightController(camera, canvas);
    const position = new Vector3(4, 3, 2);
    const lookTarget = new Vector3(-1, 0.5, -2);

    controller.flyToPose(position, lookTarget);
    controller.update(6);

    expect(camera.position.distanceTo(position)).toBeLessThan(1e-10);
    expect(controller.mode).toBe("flight");
    controller.dispose();
  });

  it.each(["flight", "orbit"])("dollies without rotating or selecting during a %s pinch", (mode) => {
    const canvas = createCanvas();
    const camera = new PerspectiveCamera();
    const target = new Vector3();
    camera.position.z = 100;
    const onCanvasClick = vi.fn();
    const onCanvasHoldComplete = vi.fn();
    const onCanvasDrag = vi.fn();
    const controller = new FlightController(camera, canvas, {
      getDollyTarget: () => target,
      onCanvasClick,
      onCanvasDrag,
      onCanvasHoldStart: () => true,
      onCanvasHoldComplete,
    });
    if (mode === "orbit") controller.enterOrbitMode(target);
    const orientation = camera.quaternion.clone();
    const touch = (type: string, pointerId: number, clientX: number) => {
      const receiver = type === "pointerdown" ? canvas : window;
      receiver.dispatchEvent(pointerEvent(type, { pointerType: "touch", pointerId, clientX }));
    };

    touch("pointerdown", 1, 100);
    touch("pointerdown", 2, 200);
    controller.update(2);
    expect(onCanvasHoldComplete).not.toHaveBeenCalled();
    touch("pointermove", 1, 110);
    touch("pointermove", 2, 210);
    controller.update(0.016);
    expect(camera.position.z).toBe(100);
    touch("pointermove", 1, 60);
    touch("pointermove", 2, 260);
    controller.update(0.016);
    expect(camera.position.z).toBeCloseTo(50);
    touch("pointermove", 1, 110);
    touch("pointermove", 2, 210);
    touch("pointerup", 1, 110);
    expect(camera.position.z).toBeCloseTo(100);
    expect(camera.quaternion.equals(orientation)).toBe(true);
    expect(onCanvasDrag).not.toHaveBeenCalled();

    touch("pointermove", 2, 215);
    expect(onCanvasDrag).toHaveBeenLastCalledWith(5, 0);
    touch("pointerup", 2, 215);
    expect(onCanvasClick).not.toHaveBeenCalled();
    touch("pointerdown", 2, 215);
    touch("pointerup", 2, 215);
    expect(onCanvasClick).toHaveBeenCalledTimes(1);
    controller.dispose();
  });

  it.each(["flight", "orbit"])("twists around the line of sight while pinching in %s", (mode) => {
    const canvas = createCanvas();
    const camera = new PerspectiveCamera();
    const target = new Vector3();
    camera.position.set(6, 8, 0);
    camera.lookAt(target);
    const controller = new FlightController(camera, canvas, { getDollyTarget: () => target });
    if (mode === "orbit") controller.enterOrbitMode(target);
    const pose = camera.quaternion.clone();
    const axis = camera.getWorldDirection(new Vector3());
    const touch = (type: string, pointerId: number, x: number, y: number) => {
      (type === "pointerdown" ? canvas : window).dispatchEvent(pointerEvent(type, {
        pointerType: "touch", pointerId, clientX: x, clientY: y,
      }));
    };
    touch("pointerdown", 1, 50, 100);
    touch("pointerdown", 2, 150, 100);
    touch("pointermove", 1, 100, 0);
    touch("pointermove", 2, 100, 200);
    controller.update(0.016);
    const clockwise = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    expect(clockwise.distanceTo(new Vector3(0, 1, 0).applyQuaternion(pose))).toBeLessThan(1e-10);
    expect(camera.getWorldDirection(new Vector3()).distanceTo(axis)).toBeLessThan(1e-10);
    expect(camera.position.length()).toBeCloseTo(5);

    touch("pointermove", 1, 0, 100);
    touch("pointermove", 2, 200, 100);
    touch("pointerup", 2, 200, 100);
    expect(camera.quaternion.angleTo(pose)).toBeLessThan(1e-7);
    expect(camera.position.length()).toBeCloseTo(5);
    controller.dispose();
  });

  it.each(["pointercancel", "lostpointercapture", "blur"])(
    "recovers mouse input after interrupted touches (%s)",
    (reason) => {
      const canvas = createCanvas();
      const onCanvasClick = vi.fn();
      const controller = new FlightController(new PerspectiveCamera(), canvas, { onCanvasClick });
      for (const pointerId of [2, 3]) {
        canvas.dispatchEvent(pointerEvent("pointerdown", { pointerType: "touch", pointerId }));
      }
      window.dispatchEvent(pointerEvent("pointerup"));
      if (reason === "blur") window.dispatchEvent(new Event(reason));
      else {
        for (const pointerId of [2, 3]) {
          canvas.dispatchEvent(pointerEvent(reason, { pointerType: "touch", pointerId }));
        }
      }
      expect(onCanvasClick).not.toHaveBeenCalled();
      canvas.dispatchEvent(pointerEvent("pointerdown"));
      window.dispatchEvent(pointerEvent("pointerup"));
      expect(onCanvasClick).toHaveBeenCalledTimes(1);
      controller.dispose();
    },
  );

  it("selects a slightly unsteady tap and reserves double-click centering for the mouse", () => {
    const canvas = createCanvas();
    const onCanvasClick = vi.fn();
    const onCanvasDoubleClick = vi.fn();
    const onCanvasDrag = vi.fn();
    const controller = new FlightController(new PerspectiveCamera(), canvas, {
      onCanvasClick,
      onCanvasDoubleClick,
      onCanvasDrag,
      onCanvasHoldStart: () => true,
    });
    const touch = { pointerType: "touch" };
    canvas.dispatchEvent(pointerEvent("pointerdown", touch));
    window.dispatchEvent(pointerEvent("pointermove", { ...touch, clientX: 26 }));
    window.dispatchEvent(pointerEvent("pointerup", { ...touch, clientX: 26 }));
    expect(onCanvasClick).toHaveBeenCalledWith(20, 30, "touch");
    expect(onCanvasDrag).not.toHaveBeenCalled();
    canvas.dispatchEvent(pointerEvent("dblclick"));
    expect(onCanvasDoubleClick).not.toHaveBeenCalled();

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    window.dispatchEvent(pointerEvent("pointerup"));
    canvas.dispatchEvent(pointerEvent("dblclick"));
    expect(onCanvasDoubleClick).toHaveBeenCalledWith(20, 30);
    controller.dispose();
  });

  it.each(["lift", "cancel", "pinch", "blur"])("magnifies without travelling on touch %s", (end) => {
    const canvas = createCanvas();
    const onCanvasClick = vi.fn();
    const onCanvasHoldStart = vi.fn(() => true);
    const onTouchLens = vi.fn();
    const onTouchStart = vi.fn();
    const camera = new PerspectiveCamera();
    const before = camera.quaternion.clone();
    const controller = new FlightController(camera, canvas, {
      onCanvasClick, onCanvasHoldStart, onTouchLens, onTouchStart,
    });
    const touch = { pointerType: "touch" };
    canvas.dispatchEvent(pointerEvent("pointerdown", touch));
    expect(onTouchStart).toHaveBeenCalledWith(20, 30);
    controller.update(0.3);
    window.dispatchEvent(pointerEvent("pointermove", { ...touch, clientX: 24 }));
    expect(onTouchLens).not.toHaveBeenCalled();
    controller.update(3);
    expect(onCanvasHoldStart).not.toHaveBeenCalled();
    expect(onTouchLens).toHaveBeenCalledWith({ x: 20, y: 30 });
    window.dispatchEvent(pointerEvent("pointermove", { ...touch, clientX: 90 }));
    expect(onTouchLens).toHaveBeenLastCalledWith({ x: 90, y: 30 });
    expect(camera.quaternion.equals(before)).toBe(true);
    if (end === "pinch") canvas.dispatchEvent(pointerEvent("pointerdown", { ...touch, pointerId: 2 }));
    if (end === "cancel") canvas.dispatchEvent(pointerEvent("pointercancel", touch));
    if (end === "blur") window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(pointerEvent("pointerup", { ...touch, clientX: 90 }));
    expect(onTouchLens).toHaveBeenLastCalledWith(null);
    if (end === "lift") expect(onCanvasClick).toHaveBeenCalledWith(90, 30, "lens");
    else expect(onCanvasClick).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("completes a stationary hold and suppresses the following click", () => {
    const camera = new PerspectiveCamera();
    const canvas = createCanvas();
    const onCanvasClick = vi.fn();
    const onCanvasHoldProgress = vi.fn();
    const onCanvasHoldComplete = vi.fn();
    const controller = new FlightController(camera, canvas, {
      onCanvasClick,
      onCanvasHoldStart: () => true,
      onCanvasHoldProgress,
      onCanvasHoldComplete,
    });

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    controller.update(0.25);
    expect(onCanvasHoldProgress).not.toHaveBeenCalled();
    controller.update(0.75);
    expect(onCanvasHoldProgress).toHaveBeenLastCalledWith(0.5);
    controller.update(0.75);
    expect(onCanvasHoldComplete).toHaveBeenCalledTimes(1);

    window.dispatchEvent(pointerEvent("pointerup"));
    expect(onCanvasClick).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("cancels the hold when pointer movement becomes a drag", () => {
    const camera = new PerspectiveCamera();
    const canvas = createCanvas();
    const onCanvasHoldCancel = vi.fn();
    const onCanvasHoldComplete = vi.fn();
    const controller = new FlightController(camera, canvas, {
      onCanvasHoldStart: () => true,
      onCanvasHoldCancel,
      onCanvasHoldComplete,
    });

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    controller.update(0.5);
    window.dispatchEvent(pointerEvent("pointermove", { clientX: 26 }));
    controller.update(2);

    expect(onCanvasHoldCancel).toHaveBeenCalledTimes(1);
    expect(onCanvasHoldComplete).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("lets a scene consume an unlocked drag without rotating the camera", () => {
    const camera = new PerspectiveCamera();
    const initialQuaternion = camera.quaternion.clone();
    const canvas = createCanvas();
    const onCanvasDrag = vi.fn(() => true);
    const controller = new FlightController(camera, canvas, { onCanvasDrag });

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    window.dispatchEvent(pointerEvent("pointermove", { clientX: 32, clientY: 24 }));

    expect(onCanvasDrag).toHaveBeenCalledWith(12, -6);
    expect(camera.quaternion.angleTo(initialQuaternion)).toBeLessThan(1e-12);
    controller.dispose();
  });

  it("keeps a short hold as an ordinary click", () => {
    const camera = new PerspectiveCamera();
    const canvas = createCanvas();
    const onCanvasClick = vi.fn();
    const onCanvasHoldCancel = vi.fn();
    const controller = new FlightController(camera, canvas, {
      onCanvasClick,
      onCanvasHoldStart: () => true,
      onCanvasHoldCancel,
    });

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    controller.update(0.5);
    window.dispatchEvent(pointerEvent("pointerup"));

    expect(onCanvasHoldCancel).toHaveBeenCalledTimes(1);
    expect(onCanvasClick).toHaveBeenCalledWith(20, 30, "mouse");
    controller.dispose();
  });

  it("lets Escape cancel the gesture without selecting on release", () => {
    const camera = new PerspectiveCamera();
    const canvas = createCanvas();
    const onCanvasClick = vi.fn();
    const onCanvasHoldCancel = vi.fn();
    const controller = new FlightController(camera, canvas, {
      onCanvasClick,
      onCanvasHoldStart: () => true,
      onCanvasHoldCancel,
    });

    canvas.dispatchEvent(pointerEvent("pointerdown"));
    controller.update(0.5);
    window.dispatchEvent(
      Object.assign(new Event("keydown"), {
        code: "Escape",
        repeat: false,
        shiftKey: false,
      }),
    );
    window.dispatchEvent(pointerEvent("pointerup"));

    expect(onCanvasHoldCancel).toHaveBeenCalledTimes(1);
    expect(onCanvasClick).not.toHaveBeenCalled();
    controller.dispose();
  });
});
