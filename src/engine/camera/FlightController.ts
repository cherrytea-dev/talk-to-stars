import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three/webgpu";

import { cameraRefocusDuration, interpolateCameraRefocus } from "./cameraRefocus";
import {
  applyLocalFlightRotation,
  applyLocalOrbitRotation,
  applyLocalRollRotation,
  clamp,
  dampingAlpha,
  MAX_FLIGHT_SPEED,
  relativeFlightRateForSpeed,
  scaleOrbitDistance,
  speedForPreset,
} from "./flightMath";
import { getHoldToFlyProgress } from "./holdToFly";

export type CameraMode = "flight" | "orbit" | "fly-to";

interface FlightControllerOptions {
  onCanvasClick?: (clientX: number, clientY: number, pointerType: string) => void;
  onCanvasDoubleClick?: (clientX: number, clientY: number) => void;
  onCanvasDrag?: (deltaX: number, deltaY: number) => boolean;
  onTouchStart?: (x: number, y: number) => void;
  onTouchLens?: (point: { x: number; y: number } | null) => void;
  onCanvasHoldStart?: (clientX: number, clientY: number) => boolean;
  onCanvasHoldProgress?: (progress: number) => void;
  onCanvasHoldComplete?: () => void;
  onCanvasHoldCancel?: () => void;
  onResetRequest?: () => void;
  getDollyTarget?: () => Vector3 | null;
  constrainTravel?: (start: Vector3, end: Vector3) => boolean;
  getWheelTravelScale?: () => number;
  shouldGuideInwardWheel?: () => boolean;
}

interface FlyAnimation {
  elapsed: number;
  duration: number;
  fromPosition: Vector3;
  toPosition: Vector3;
  fromQuaternion: Quaternion;
  toQuaternion: Quaternion;
  lookTarget: Vector3;
  completionMode: "flight" | "orbit";
  radialPath?: {
    target: Vector3;
    direction: Vector3;
    turn?: Quaternion;
    initialAim?: Quaternion;
    fromDistance: number;
    toDistance: number;
  };
}

interface RefocusAnimation {
  elapsed: number;
  duration: number;
  fromQuaternion: Quaternion;
  toQuaternion: Quaternion;
}

const WORLD_UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, -1);
const RIGHT = new Vector3(1, 0, 0);
const MIN_SPEED = 0.25;
const MIN_ORBIT_DISTANCE = 1e-9;
const WHEEL_DOLLY_SENSITIVITY = 0.0015;
const TOUCH_TAP_SLOP_PX = 8;
const TOUCH_LENS_DELAY_SECONDS = 0.45;
const MOUSE_DRAG_SLOP_PX = 4;
const KEYBOARD_ROLL_SPEED = Math.PI / 2;

export class FlightController {
  readonly velocity = new Vector3();

  mode: CameraMode = "flight";
  speed = 18;

  private readonly pressedKeys = new Set<string>();
  private readonly desiredVelocity = new Vector3();
  private readonly travelStart = new Vector3();
  private readonly forward = new Vector3();
  private readonly right = new Vector3();
  private readonly orbitOffset = new Vector3();
  private readonly orbitTarget = new Vector3();
  private readonly lookMatrix = new Matrix4();
  private readonly flightYawRotation = new Quaternion();
  private readonly flightPitchRotation = new Quaternion();
  private readonly rollRotation = new Quaternion();
  private readonly orbitRotationAxis = new Vector3();
  private readonly orbitYawRotation = new Quaternion();
  private readonly orbitPitchRotation = new Quaternion();
  private readonly options: FlightControllerOptions;
  private guideInwardWheel = false;

  private orbitDistance = 20;
  private flyAnimation: FlyAnimation | null = null;
  private refocusAnimation: RefocusAnimation | null = null;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pointerType = "";
  private touchPairX = 0;
  private touchPairY = 0;
  private pointerMoved = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private temporaryFlightActive = false;
  private temporaryOrbitActive = false;
  private userInteractionRevision = 0;
  private touchElapsed = 0;
  private magnifying = false;
  private canvasHoldActive = false;
  private canvasHoldCompleted = false;
  private canvasHoldElapsed = 0;
  private canvasHoldProgress = 0;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    options: FlightControllerOptions = {},
  ) {
    this.options = options;
    this.addEventListeners();
  }

  update(deltaSeconds: number) {
    const wallClockElapsed = Math.max(deltaSeconds, 0);

    if (this.pointers.size === 2) this.sampleTouchPair(true);
    if (this.pointerType === "touch" && !this.pointerMoved && this.pointers.size === 1) {
      this.touchElapsed += wallClockElapsed;
      if (!this.magnifying && this.touchElapsed >= TOUCH_LENS_DELAY_SECONDS && this.options.onTouchLens) {
        this.magnifying = true;
        this.options.onTouchLens({ x: this.pointerStartX, y: this.pointerStartY });
      }
    }
    if (this.updateCanvasHold(wallClockElapsed)) return;

    if (this.refocusAnimation) {
      this.updateRefocusAnimation(Math.min(wallClockElapsed, 0.25));
      return;
    }

    if (this.mode === "fly-to") {
      // Automatic travel has a wall-clock duration. Capping its delta made a
      // five-second L6 flight take tens of seconds when the catalogue scene
      // rendered below 4 FPS.
      this.updateFlyAnimation(wallClockElapsed);
      return;
    }

    const elapsed = Math.min(wallClockElapsed, 0.25);
    const delta = Math.min(elapsed, 0.05);
    const rollAxis =
      Number(this.isPressed("KeyQ", "BracketLeft")) -
      Number(this.isPressed("KeyE", "BracketRight"));

    if (rollAxis !== 0) {
      this.applyRollRotation(rollAxis * KEYBOARD_ROLL_SPEED * delta);
    }

    if (this.usesOrbitControls()) {
      this.updateOrbitCamera();
      return;
    }

    const forwardAxis =
      Number(this.isPressed("KeyW", "ArrowUp")) - Number(this.isPressed("KeyS", "ArrowDown"));
    const strafeAxis =
      Number(this.isPressed("KeyD", "ArrowRight")) - Number(this.isPressed("KeyA", "ArrowLeft"));
    const verticalAxis =
      Number(this.pressedKeys.has("Space")) - Number(this.pressedKeys.has("KeyC"));

    this.forward.copy(FORWARD).applyQuaternion(this.camera.quaternion);
    this.right.copy(RIGHT).applyQuaternion(this.camera.quaternion);

    if (forwardAxis !== 0 || strafeAxis !== 0 || verticalAxis !== 0) {
      const target = forwardAxis !== 0 || strafeAxis !== 0 ? this.options.getDollyTarget?.() : null;
      const forwardSpeed = target
        ? Math.max(this.camera.position.distanceTo(target), MIN_ORBIT_DISTANCE) *
          relativeFlightRateForSpeed(this.speed)
        : this.speed;

      this.desiredVelocity
        .set(0, 0, 0)
        .addScaledVector(this.forward, forwardAxis * forwardSpeed)
        .addScaledVector(this.right, strafeAxis * forwardSpeed)
        .addScaledVector(WORLD_UP, verticalAxis * this.speed);
      this.velocity.lerp(this.desiredVelocity, dampingAlpha(10, delta));
    } else {
      this.velocity.lerp(this.desiredVelocity.set(0, 0, 0), dampingAlpha(7, delta));
    }

    if (
      forwardAxis === 0 &&
      strafeAxis === 0 &&
      verticalAxis === 0 &&
      this.velocity.lengthSq() < 1e-8
    ) {
      this.velocity.set(0, 0, 0);
    }

    if (this.velocity.lengthSq() > 0) {
      this.travelStart.copy(this.camera.position);
      this.camera.position.addScaledVector(this.velocity, delta);
      this.options.constrainTravel?.(this.travelStart, this.camera.position);
    }
  }

  setSpeed(speed: number) {
    this.speed = clamp(speed, MIN_SPEED, MAX_FLIGHT_SPEED);
  }

  getUserInteractionRevision() {
    return this.userInteractionRevision;
  }

  rollView(radians: number) {
    if (!Number.isFinite(radians) || radians === 0 || this.mode === "fly-to") return;

    this.userInteractionRevision += 1;
    this.refocusAnimation = null;
    this.applyRollRotation(radians);
  }

  enterFlightMode() {
    this.clearTemporaryCameraMode();
    this.mode = "flight";
    this.flyAnimation = null;
    this.refocusAnimation = null;
    this.velocity.set(0, 0, 0);
  }

  enterOrbitMode(target: Vector3) {
    this.clearTemporaryCameraMode();
    this.mode = "orbit";
    this.flyAnimation = null;
    this.refocusAnimation = null;
    this.velocity.set(0, 0, 0);
    this.syncOrbitFromCamera(target);
    this.updateOrbitCamera();
  }

  centerOn(target: Vector3) {
    if (target.distanceToSquared(this.camera.position) < 1e-16) return;

    if (this.mode === "fly-to") {
      this.enterFlightMode();
    }

    if (this.mode === "orbit") {
      this.syncOrbitFromCamera(target, false);
      this.updateOrbitCamera();
    }

    const screenUp = WORLD_UP.clone().applyQuaternion(this.camera.quaternion);
    const viewDirection = target.clone().sub(this.camera.position).normalize();
    screenUp.addScaledVector(viewDirection, -screenUp.dot(viewDirection));
    if (screenUp.lengthSq() < 1e-8) {
      screenUp.copy(Math.abs(viewDirection.y) < 0.999 ? WORLD_UP : RIGHT);
      screenUp.addScaledVector(viewDirection, -screenUp.dot(viewDirection));
    }
    screenUp.normalize();

    const toQuaternion = new Quaternion().setFromRotationMatrix(
      this.lookMatrix.lookAt(this.camera.position, target, screenUp),
    );
    const duration = cameraRefocusDuration(this.camera.quaternion.angleTo(toQuaternion));

    this.velocity.set(0, 0, 0);
    if (duration === 0) {
      this.refocusAnimation = null;
      this.camera.quaternion.copy(toQuaternion);
      return;
    }

    this.refocusAnimation = {
      elapsed: 0,
      duration,
      fromQuaternion: this.camera.quaternion.clone(),
      toQuaternion,
    };
  }

  syncOrbitAfterCollision() {
    if (this.usesOrbitControls()) this.syncOrbitFromCamera(this.orbitTarget, false);
  }

  updateOrbitTarget(target: Vector3) {
    if (this.mode === "orbit") {
      this.orbitTarget.copy(target);
      if (!this.temporaryFlightActive) this.updateOrbitCamera();
      return;
    }

    if (this.mode === "flight" && this.temporaryOrbitActive) {
      this.orbitTarget.copy(target);
      this.updateOrbitCamera();
    }
  }

  flyTo(
    target: Vector3,
    arrivalDistance: number,
    completionMode: FlyAnimation["completionMode"] = "flight",
    arrivalDirection?: Vector3,
  ) {
    const approachDirection = this.camera.position.clone().sub(target);

    if (approachDirection.lengthSq() < 1e-8) {
      approachDirection.copy(FORWARD).applyQuaternion(this.camera.quaternion).multiplyScalar(-1);
    }

    approachDirection.normalize();

    const toDistance = Math.max(arrivalDistance, MIN_ORBIT_DISTANCE);
    const endDirection = arrivalDirection ?? approachDirection;
    const toPosition = target.clone().addScaledVector(endDirection, toDistance);
    this.startFlyAnimation(toPosition, target, completionMode, {
      target: target.clone(),
      direction: approachDirection.clone(),
      turn: arrivalDirection ? new Quaternion().setFromUnitVectors(approachDirection, endDirection) : undefined,
      fromDistance: Math.max(this.camera.position.distanceTo(target), MIN_ORBIT_DISTANCE),
      toDistance,
    });
  }

  flyToView(target: Vector3, arrivalDistance: number, viewDirection: Vector3) {
    const direction = viewDirection.clone().normalize();
    if (direction.lengthSq() < 1e-8) return;
    const toPosition = target
      .clone()
      .addScaledVector(direction, Math.max(arrivalDistance, MIN_ORBIT_DISTANCE));
    const lookTarget = target.clone().addScaledVector(direction, Math.max(arrivalDistance * 10, 1));
    this.startFlyAnimation(toPosition, lookTarget, "flight");
  }

  flyToPose(
    position: Vector3,
    lookTarget: Vector3,
    completionMode: FlyAnimation["completionMode"] = "flight",
  ) {
    if (position.distanceToSquared(lookTarget) < 1e-16) return;
    this.startFlyAnimation(position.clone(), lookTarget.clone(), completionMode);
  }

  private startFlyAnimation(
    toPosition: Vector3,
    lookTarget: Vector3,
    completionMode: FlyAnimation["completionMode"],
    radialPath?: FlyAnimation["radialPath"],
  ) {
    const distance = this.camera.position.distanceTo(toPosition);
    // Keep the user's current screen-up direction while centring the target.
    // Using global +Y here introduced a visible roll during Fly to, especially
    // for the thin Milky Way disk at L4/L5.
    const screenUp = WORLD_UP.clone().applyQuaternion(this.camera.quaternion);
    const viewDirection = lookTarget.clone().sub(toPosition).normalize();
    if (Math.abs(screenUp.dot(viewDirection)) > 0.999) screenUp.copy(WORLD_UP);
    const lookMatrix = this.lookMatrix.lookAt(toPosition, lookTarget, screenUp);
    const toQuaternion = new Quaternion().setFromRotationMatrix(lookMatrix);

    if (radialPath?.turn) radialPath.initialAim = radialPath.turn.clone().invert().multiply(toQuaternion);
    this.mode = "fly-to";
    this.velocity.set(0, 0, 0);
    this.flyAnimation = {
      elapsed: 0,
      duration: clamp(Math.log10(distance + 1) * 0.9, 1.4, 5.5),
      fromPosition: this.camera.position.clone(),
      toPosition,
      fromQuaternion: this.camera.quaternion.clone(),
      toQuaternion,
      lookTarget: lookTarget.clone(),
      completionMode,
      radialPath,
    };
  }

  stop() {
    this.cancelCanvasHold(true);
    this.velocity.set(0, 0, 0);
    this.refocusAnimation = null;

    if (this.mode === "fly-to") {
      this.enterFlightMode();
    }
  }

  rebase(shift: Vector3, destinationLocal?: Vector3) {
    this.camera.position.sub(shift);
    this.orbitTarget.sub(shift);

    if (this.flyAnimation) {
      this.flyAnimation.fromPosition.sub(shift);
      this.flyAnimation.toPosition.sub(shift);
      const { lookTarget, radialPath } = this.flyAnimation;
      if (radialPath && destinationLocal) {
        // Repeated subtraction from a galaxy-scale coordinate loses small moon offsets.
        radialPath.target.copy(destinationLocal);
        lookTarget.copy(destinationLocal);
      } else {
        lookTarget.sub(shift);
        radialPath?.target.sub(shift);
      }
    }
  }

  async requestPointerLock() {
    await this.canvas.requestPointerLock();
  }

  isPointerLocked() {
    return document.pointerLockElement === this.canvas;
  }

  dispose() {
    this.cancelCanvasHold(true);
    this.clearPointers();
    this.pressedKeys.clear();
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    document.removeEventListener("pointerlockchange", this.handlePointerLockChange);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("dblclick", this.handleDoubleClick);
    this.canvas.removeEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.removeEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.removeEventListener("lostpointercapture", this.handlePointerCancel);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("contextmenu", this.preventContextMenu);
  }

  finishFlyTo() {
    if (this.flyAnimation) this.updateFlyAnimation(this.flyAnimation.duration);
  }

  private updateFlyAnimation(deltaSeconds: number) {
    const animation = this.flyAnimation;

    if (!animation) {
      this.enterFlightMode();
      return;
    }

    animation.elapsed += deltaSeconds;
    const rawProgress = clamp(animation.elapsed / animation.duration, 0, 1);
    const smoothProgress = rawProgress * rawProgress * (3 - 2 * rawProgress);

    if (animation.radialPath) {
      const { target, direction, fromDistance, toDistance } = animation.radialPath;
      const distance = Math.exp(
        Math.log(fromDistance) + (Math.log(toDistance) - Math.log(fromDistance)) * smoothProgress,
      );
      const offset = this.camera.position.copy(direction);
      if (animation.radialPath.turn && animation.radialPath.initialAim) {
        const turn = new Quaternion().slerp(animation.radialPath.turn, smoothProgress);
        offset.applyQuaternion(turn);
        this.camera.quaternion.slerpQuaternions(animation.fromQuaternion, animation.radialPath.initialAim, smoothProgress)
          .premultiply(turn);
      }
      offset.multiplyScalar(distance).add(target);
    } else {
      this.camera.position.lerpVectors(
        animation.fromPosition,
        animation.toPosition,
        smoothProgress,
      );
    }
    if (!animation.radialPath?.turn) {
      this.camera.quaternion.slerpQuaternions(
        animation.fromQuaternion, animation.toQuaternion, smoothProgress,
      );
    }

    if (rawProgress >= 1) {
      const target = animation.lookTarget.clone();
      const completionMode = animation.completionMode;
      this.flyAnimation = null;
      if (completionMode === "orbit") {
        this.enterOrbitMode(target);
      } else {
        this.enterFlightMode();
      }
    }
  }

  private updateRefocusAnimation(deltaSeconds: number) {
    const animation = this.refocusAnimation;
    if (!animation) return;

    animation.elapsed += deltaSeconds;
    const progress = clamp(animation.elapsed / animation.duration, 0, 1);
    interpolateCameraRefocus(
      this.camera.quaternion,
      animation.fromQuaternion,
      animation.toQuaternion,
      progress,
    );

    if (progress >= 1) this.refocusAnimation = null;
  }

  private updateOrbitCamera() {
    this.orbitOffset.setLength(Math.max(this.orbitDistance, MIN_ORBIT_DISTANCE));
    this.camera.position.copy(this.orbitTarget).add(this.orbitOffset);
  }

  private syncOrbitFromCamera(target: Vector3, alignCamera = true) {
    this.orbitTarget.copy(target);
    this.orbitOffset.copy(this.camera.position).sub(target);
    if (this.orbitOffset.lengthSq() < MIN_ORBIT_DISTANCE * MIN_ORBIT_DISTANCE) {
      this.orbitOffset
        .copy(FORWARD)
        .applyQuaternion(this.camera.quaternion)
        .multiplyScalar(-MIN_ORBIT_DISTANCE);
      this.camera.position.copy(target).add(this.orbitOffset);
    }
    this.orbitDistance = Math.max(this.orbitOffset.length(), MIN_ORBIT_DISTANCE);

    if (!alignCamera) return;

    const screenUp = WORLD_UP.clone().applyQuaternion(this.camera.quaternion);
    const viewDirection = target.clone().sub(this.camera.position).normalize();
    screenUp.addScaledVector(viewDirection, -screenUp.dot(viewDirection));
    if (screenUp.lengthSq() < 1e-8) {
      screenUp.copy(Math.abs(viewDirection.y) < 0.999 ? WORLD_UP : RIGHT);
      screenUp.addScaledVector(viewDirection, -screenUp.dot(viewDirection));
    }
    screenUp.normalize();
    this.lookMatrix.lookAt(this.camera.position, target, screenUp);
    this.camera.quaternion.setFromRotationMatrix(this.lookMatrix);
  }

  private usesOrbitControls() {
    return (
      (this.mode === "orbit" && !this.temporaryFlightActive) ||
      (this.mode === "flight" && this.temporaryOrbitActive)
    );
  }

  private beginTemporaryCameraMode() {
    if (this.mode === "orbit") {
      this.temporaryFlightActive = true;
      return;
    }

    if (this.mode === "flight") {
      const target = this.options.getDollyTarget?.();
      if (!target) return;
      this.temporaryOrbitActive = true;
      this.syncOrbitFromCamera(target, false);
      this.centerOn(target);
    }
  }

  private endTemporaryCameraMode() {
    if (this.temporaryFlightActive && this.mode === "orbit") {
      this.syncOrbitFromCamera(this.orbitTarget);
      this.updateOrbitCamera();
    }

    this.clearTemporaryCameraMode();
  }

  private clearTemporaryCameraMode() {
    this.temporaryFlightActive = false;
    this.temporaryOrbitActive = false;
  }

  private applyFlightRotation(deltaX: number, deltaY: number) {
    if (deltaX !== 0 || deltaY !== 0) this.userInteractionRevision += 1;
    this.refocusAnimation = null;
    const sensitivity = 0.0022;
    applyLocalFlightRotation(
      this.camera.quaternion,
      -deltaX * sensitivity,
      -deltaY * sensitivity,
      this.flightYawRotation,
      this.flightPitchRotation,
    );
  }

  private applyOrbitRotation(deltaX: number, deltaY: number) {
    if (deltaX !== 0 || deltaY !== 0) this.userInteractionRevision += 1;
    this.refocusAnimation = null;
    const sensitivity = 0.003;
    applyLocalOrbitRotation(
      this.camera.quaternion,
      this.orbitOffset,
      -deltaX * sensitivity,
      -deltaY * sensitivity,
      this.orbitRotationAxis,
      this.orbitYawRotation,
      this.orbitPitchRotation,
    );
    this.updateOrbitCamera();
  }

  private applyRollRotation(radians: number) {
    applyLocalRollRotation(this.camera.quaternion, radians, this.rollRotation);
  }

  private isPressed(primary: string, secondary: string) {
    return this.pressedKeys.has(primary) || this.pressedKeys.has(secondary);
  }

  private addEventListeners() {
    window.addEventListener("keydown", this.handleKeyDown, { passive: false });
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("dblclick", this.handleDoubleClick);
    this.canvas.addEventListener("pointerleave", this.handlePointerLeave);
    this.canvas.addEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.addEventListener("lostpointercapture", this.handlePointerCancel);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.preventContextMenu);
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      (event.code === "Space" && event.target instanceof HTMLButtonElement)
    ) {
      return;
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }

    if (event.code === "Escape") this.cancelCanvasHold(true);

    if (
      this.isMovementKey(event.code) ||
      this.isRollKey(event.code) ||
      event.code === "ShiftLeft" ||
      event.code === "ShiftRight"
    ) {
      this.refocusAnimation = null;
    }
    if ((this.isMovementKey(event.code) || this.isRollKey(event.code)) && !event.repeat) {
      this.userInteractionRevision += 1;
    }

    if (event.code === "KeyR" && !event.repeat) {
      this.options.onResetRequest?.();
      return;
    }

    const presetMatch = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (presetMatch && !event.metaKey && !event.ctrlKey && !event.altKey) {
      this.setSpeed(speedForPreset(Number(presetMatch[1])));
      return;
    }

    this.pressedKeys.add(event.code);

    if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) {
      this.beginTemporaryCameraMode();
      return;
    }

    if (this.mode === "orbit" && !this.temporaryFlightActive && this.isMovementKey(event.code)) {
      this.enterFlightMode();
      this.pressedKeys.add(event.code);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    this.pressedKeys.delete(event.code);
    if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.shiftKey) {
      this.endTemporaryCameraMode();
    }
    if (!event.shiftKey) {
      this.pressedKeys.delete("ShiftLeft");
      this.pressedKeys.delete("ShiftRight");
    }
  };

  private readonly handleBlur = () => {
    this.cancelCanvasHold(true);
    this.endTemporaryCameraMode();
    this.pressedKeys.clear();
    this.clearPointers();
  };

  private clearPointers() {
    for (const id of this.pointers.keys()) {
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
    }
    this.pointers.clear();
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (this.pointers.size && (this.pointerType !== "touch" || event.pointerType !== "touch")) return;
    this.pointerType = event.pointerType;

    if (this.pointers.size === 2) this.sampleTouchPair(true);
    this.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    this.canvas.setPointerCapture(event.pointerId);
    if (this.pointers.size > 1) {
      this.cancelCanvasHold();
      this.pointerMoved = true;
      this.sampleTouchPair(false);
      return;
    }

    this.refocusAnimation = null;

    if (event.shiftKey && !this.temporaryFlightActive && !this.temporaryOrbitActive) {
      this.beginTemporaryCameraMode();
    }

    this.pointerMoved = false;
    this.canvasHoldCompleted = false;
    this.pointerStartX = event.clientX;
    this.pointerStartY = event.clientY;

    if (event.pointerType === "touch") {
      this.touchElapsed = 0;
      this.options.onTouchStart?.(event.clientX, event.clientY);
      return;
    }
    if (!event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
      this.canvasHoldActive =
        this.options.onCanvasHoldStart?.(event.clientX, event.clientY) ?? false;
      this.canvasHoldElapsed = 0;
      this.canvasHoldProgress = 0;
    }
  };

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (this.isPointerLocked() && event.pointerType !== "touch") {
      if (this.usesOrbitControls()) {
        this.applyOrbitRotation(event.movementX, event.movementY);
      } else {
        this.applyFlightRotation(event.movementX, event.movementY);
      }
      return;
    }

    const point = this.pointers.get(event.pointerId);
    if (!point) return;
    const deltaX = event.clientX - point.x;
    const deltaY = event.clientY - point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    if (this.pointers.size > 1) return;

    const drift = Math.hypot(event.clientX - this.pointerStartX, event.clientY - this.pointerStartY);
    const touch = this.pointerType === "touch";
    if (this.magnifying) {
      this.options.onTouchLens?.({ x: point.x, y: point.y });
      return;
    }
    if (drift > (touch ? TOUCH_TAP_SLOP_PX : MOUSE_DRAG_SLOP_PX)) this.pointerMoved = true;

    if (this.canvasHoldActive) {
      if (drift <= MOUSE_DRAG_SLOP_PX) return;
      this.cancelCanvasHold();
    }
    if (touch && !this.pointerMoved) return;

    if (this.options.onCanvasDrag?.(deltaX, deltaY)) return;

    if (this.usesOrbitControls()) {
      this.applyOrbitRotation(deltaX, deltaY);
    } else if (this.mode === "flight" || this.temporaryFlightActive) {
      this.applyFlightRotation(deltaX, deltaY);
    }
  };

  private readonly handlePointerUp = (event: PointerEvent) => {
    if (event.button === 0) this.finishPointer(event, true);
  };

  private readonly handlePointerLeave = (event: PointerEvent) => {
    if (this.pointers.has(event.pointerId)) this.cancelCanvasHold(true);
  };

  private readonly handlePointerCancel = (event: PointerEvent) => {
    this.finishPointer(event, false);
  };

  private finishPointer(event: PointerEvent, released: boolean) {
    if (!this.pointers.has(event.pointerId)) return;
    if (released && this.pointers.size === 2) this.sampleTouchPair(true);
    this.pointers.delete(event.pointerId);
    this.sampleTouchPair(false);
    const magnified = this.magnifying;
    this.cancelCanvasHold();

    if (this.canvas.hasPointerCapture(event.pointerId)) {
      this.canvas.releasePointerCapture(event.pointerId);
    }

    if (released && !this.pointerMoved && !this.isPointerLocked() && !this.canvasHoldCompleted) {
      if (this.pointerType === "touch") {
        const drift = Math.hypot(event.clientX - this.pointerStartX, event.clientY - this.pointerStartY);
        if (magnified) {
          this.options.onCanvasClick?.(event.clientX, event.clientY, "lens");
        } else if (drift <= TOUCH_TAP_SLOP_PX) {
          this.options.onCanvasClick?.(this.pointerStartX, this.pointerStartY, this.pointerType);
        }
      } else {
        this.options.onCanvasClick?.(event.clientX, event.clientY, this.pointerType);
      }
    }
    this.canvasHoldCompleted = false;
  }

  private readonly handleDoubleClick = (event: MouseEvent) => {
    // Browsers can synthesize a mouse dblclick after two touch taps.
    if (this.pointerType !== "touch") this.options.onCanvasDoubleClick?.(event.clientX, event.clientY);
  };

  private sampleTouchPair(applyMotion: boolean) {
    if (this.pointers.size !== 2) return;
    // Pointer moves arrive separately. Sample the pair once per frame and rebase on contact changes.
    const [a, b] = this.pointers.values();
    const x = b.x - a.x;
    const y = b.y - a.y;
    const previousX = this.touchPairX;
    const previousY = this.touchPairY;
    this.touchPairX = x;
    this.touchPairY = y;
    if (!applyMotion || (previousX === x && previousY === y)) return;

    const span = Math.hypot(x, y);
    const previousSpan = Math.hypot(previousX, previousY);
    if (Math.min(span, previousSpan) < 1) return;
    if (span !== previousSpan) this.dolly(Math.log(previousSpan / span) / WHEEL_DOLLY_SENSITIVITY);

    // Nearly coincident fingers have no reliable heading. Screen Y increases downward.
    if (Math.min(span, previousSpan) >= 12) {
      const turn = Math.atan2(previousX * y - previousY * x, previousX * x + previousY * y);
      this.rollView(-turn);
    }
  }

  private readonly handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    this.cancelCanvasHold(true);

    const deltaPixels =
      event.deltaY *
      (event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? Math.max(this.canvas.clientHeight, 1)
          : 1);
    this.dolly(deltaPixels);
  };

  private dolly(deltaPixels: number) {
    this.refocusAnimation = null;
    const boundedDelta = clamp(deltaPixels, -600, 600);
    if (boundedDelta !== 0) this.userInteractionRevision += 1;

    this.travelStart.copy(this.camera.position);
    if (this.usesOrbitControls()) {
      this.orbitDistance = scaleOrbitDistance(this.orbitDistance, boundedDelta);
      this.updateOrbitCamera();
      if (this.options.constrainTravel?.(this.travelStart, this.camera.position)) {
        this.syncOrbitAfterCollision();
      }
      return;
    }

    if (this.mode === "fly-to") {
      this.enterFlightMode();
    }

    const target = this.options.getDollyTarget?.();
    const referenceDistance = Math.max(
      target ? this.camera.position.distanceTo(target) : this.speed * 3,
      MIN_ORBIT_DISTANCE,
    );
    const distanceFactor = Math.exp(boundedDelta * WHEEL_DOLLY_SENSITIVITY);
    const requestedTravelScale = this.options.getWheelTravelScale?.() ?? 1;
    const travelScale = Number.isFinite(requestedTravelScale)
      ? clamp(requestedTravelScale, 0.005, 1)
      : 1;
    const travelDistance = referenceDistance * (1 - distanceFactor) * travelScale;

    if (boundedDelta > 0) this.guideInwardWheel = false;
    if (boundedDelta < 0 && this.options.shouldGuideInwardWheel?.()) {
      this.guideInwardWheel = true;
    }
    if (boundedDelta < 0 && this.guideInwardWheel && target) {
      this.forward.copy(target).sub(this.camera.position).normalize();
    } else {
      this.forward.copy(FORWARD).applyQuaternion(this.camera.quaternion).normalize();
    }
    this.camera.position.addScaledVector(this.forward, travelDistance);
    this.options.constrainTravel?.(this.travelStart, this.camera.position);
    this.velocity.set(0, 0, 0);
  }

  private readonly handlePointerLockChange = () => {
    this.cancelCanvasHold(true);
    if (!this.isPointerLocked()) {
      this.clearPointers();
    } else if (this.mode !== "flight") {
      this.enterFlightMode();
    }
  };

  private readonly preventContextMenu = (event: MouseEvent) => {
    event.preventDefault();
  };

  private updateCanvasHold(deltaSeconds: number) {
    if (!this.canvasHoldActive || this.pointers.size !== 1 || this.isPointerLocked()) return false;

    this.canvasHoldElapsed += deltaSeconds;
    const progress = getHoldToFlyProgress(this.canvasHoldElapsed);
    if (progress !== this.canvasHoldProgress) {
      this.canvasHoldProgress = progress;
      this.options.onCanvasHoldProgress?.(progress);
    }
    if (progress < 1) return false;

    this.canvasHoldActive = false;
    this.canvasHoldCompleted = true;
    this.options.onCanvasHoldComplete?.();
    return true;
  }

  private cancelCanvasHold(suppressClick = false) {
    if (this.magnifying) this.options.onTouchLens?.(null);
    this.magnifying = false;
    if (suppressClick && this.pointerType === "touch") this.pointerMoved = true;
    if (!this.canvasHoldActive) return;
    this.canvasHoldActive = false;
    if (suppressClick) this.pointerMoved = true;
    this.canvasHoldElapsed = 0;
    this.canvasHoldProgress = 0;
    this.options.onCanvasHoldCancel?.();
  }

  private isMovementKey(code: string) {
    return [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyC",
      "Space",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(code);
  }

  private isRollKey(code: string) {
    return ["KeyQ", "KeyE", "BracketLeft", "BracketRight"].includes(code);
  }
}
