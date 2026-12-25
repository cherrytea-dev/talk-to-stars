import {
  AdditiveBlending,
  BackSide,
  ClampToEdgeWrapping,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from "three/webgpu";

import { L11_BONUS_SCENE_CONTRACT } from "../../features/fictional/observableUniverseBonus";
import {
  getL11BonusDistanceInLocalFrame,
  L11_BONUS_MAX_CAMERA_DISTANCE,
  L11_BONUS_UNIVERSE_SPHERE_RADIUS,
} from "../../features/fictional/observableUniverseBonusTransition";

const CATS_BACKGROUND_DISTANCE = 40;
const CATS_BACKGROUND_OVERSCAN = 1.18;
const CATS_BACKGROUND_VERTICAL_SHIFT = 0.08;
const CATS_IMAGE_ASPECT =
  L11_BONUS_SCENE_CONTRACT.catsAsset.widthPixels / L11_BONUS_SCENE_CONTRACT.catsAsset.heightPixels;

export interface ObservableUniverseBonusLayerUpdate {
  active: boolean;
  originOffset: Vector3;
  camera: PerspectiveCamera;
  elapsedSeconds: number;
}

export class ObservableUniverseBonusLayer {
  readonly root = new Group();

  private readonly sphereCentreAbsolute = new Vector3();
  private readonly catsTexture: Texture;
  private readonly catsBackground: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly universeSphere: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly universeHalo: Mesh<SphereGeometry, MeshBasicMaterial>;
  private sphereRotationX = -0.12;
  private sphereRotationY = 0.38;

  constructor(textureLoader = new TextureLoader()) {
    this.root.name = "l11bonus-fictional-scene";
    this.root.visible = false;

    this.catsTexture = textureLoader.load(L11_BONUS_SCENE_CONTRACT.catsAsset.localUrl);
    this.catsTexture.colorSpace = SRGBColorSpace;
    this.catsTexture.wrapS = ClampToEdgeWrapping;
    this.catsTexture.wrapT = ClampToEdgeWrapping;
    this.catsBackground = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({
        map: this.catsTexture,
        side: DoubleSide,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.catsBackground.name = "l11bonus-static-cats-background";
    this.catsBackground.frustumCulled = false;
    this.catsBackground.renderOrder = -100;

    const sphereGeometry = new SphereGeometry(L11_BONUS_UNIVERSE_SPHERE_RADIUS, 80, 48);
    this.universeSphere = new Mesh(
      sphereGeometry,
      new MeshBasicMaterial({
        color: "#d2d9e2",
        toneMapped: false,
      }),
    );
    this.universeSphere.name = "l11bonus-rotating-observable-universe";
    this.universeSphere.frustumCulled = false;
    this.universeSphere.renderOrder = 5;

    this.universeHalo = new Mesh(
      new SphereGeometry(L11_BONUS_UNIVERSE_SPHERE_RADIUS * 1.18, 48, 32),
      new MeshBasicMaterial({
        color: "#91dfff",
        transparent: true,
        opacity: 0.14,
        side: BackSide,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.universeHalo.name = "l11bonus-observable-universe-halo";
    this.universeHalo.frustumCulled = false;
    this.universeHalo.renderOrder = 4;
    this.root.add(this.catsBackground, this.universeHalo, this.universeSphere);
  }

  activate(sphereCentreAbsolute: Vector3, universeSurfaceTexture: Texture) {
    this.sphereCentreAbsolute.copy(sphereCentreAbsolute);
    const previousTexture = this.universeSphere.material.map;
    if (previousTexture !== universeSurfaceTexture) previousTexture?.dispose();
    this.universeSphere.material.map = universeSurfaceTexture;
    this.universeSphere.material.needsUpdate = true;
    this.sphereRotationX = -0.12;
    this.sphereRotationY = 0.38;
    this.root.visible = true;
  }

  deactivate() {
    this.root.visible = false;
  }

  update({ active, originOffset, camera, elapsedSeconds }: ObservableUniverseBonusLayerUpdate) {
    this.root.visible = active;
    if (!active) return;

    this.root.position.copy(this.sphereCentreAbsolute).sub(originOffset);
    this.sphereRotationY += Math.min(Math.max(elapsedSeconds, 0), 0.25) * 0.07;
    this.universeSphere.rotation.set(this.sphereRotationX, this.sphereRotationY, 0);
    this.universeHalo.rotation.set(this.sphereRotationX * 0.35, -this.sphereRotationY * 0.18, 0);

    const forward = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    const backgroundHeight =
      2 * CATS_BACKGROUND_DISTANCE * Math.tan((Math.max(camera.fov, 1) * Math.PI) / 360);
    const backgroundWidth = backgroundHeight * Math.max(camera.aspect, 0.1);
    this.catsBackground.position
      .copy(camera.position)
      .addScaledVector(forward, CATS_BACKGROUND_DISTANCE)
      .addScaledVector(screenUp, -backgroundHeight * CATS_BACKGROUND_VERTICAL_SHIFT)
      .sub(this.root.position);
    this.catsBackground.quaternion.copy(camera.quaternion);
    this.catsBackground.scale.set(
      backgroundWidth * CATS_BACKGROUND_OVERSCAN,
      backgroundHeight * CATS_BACKGROUND_OVERSCAN,
      1,
    );
    setCoverCrop(this.catsTexture, Math.max(camera.aspect, 0.1), CATS_IMAGE_ASPECT);
  }

  getDistanceToSphere(cameraLocal: Vector3, originOffset: Vector3) {
    return getL11BonusDistanceInLocalFrame(
      cameraLocal.toArray(),
      this.sphereCentreAbsolute.toArray(),
      originOffset.toArray(),
    );
  }

  getSphereCentreAbsolute(output = new Vector3()) {
    return output.copy(this.sphereCentreAbsolute);
  }

  constrainCameraPosition(cameraLocal: Vector3, originOffset: Vector3) {
    const centreLocal = this.getSphereCentreAbsolute().sub(originOffset);
    const offset = cameraLocal.clone().sub(centreLocal);
    const distance = offset.length();
    if (distance <= L11_BONUS_MAX_CAMERA_DISTANCE) return false;
    cameraLocal.copy(centreLocal).addScaledVector(offset, L11_BONUS_MAX_CAMERA_DISTANCE / distance);
    return true;
  }

  rotateSphereByDrag(deltaX: number, deltaY: number) {
    if (!this.root.visible || !Number.isFinite(deltaX) || !Number.isFinite(deltaY)) return;
    this.sphereRotationY += deltaX * 0.006;
    this.sphereRotationX = Math.min(
      Math.PI * 0.48,
      Math.max(-Math.PI * 0.48, this.sphereRotationX + deltaY * 0.006),
    );
  }

  dispose() {
    this.catsBackground.geometry.dispose();
    this.catsBackground.material.dispose();
    this.catsTexture.dispose();
    this.universeSphere.geometry.dispose();
    this.universeSphere.material.map?.dispose();
    this.universeSphere.material.dispose();
    this.universeHalo.geometry.dispose();
    this.universeHalo.material.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}

function setCoverCrop(texture: Texture, viewportAspect: number, imageAspect: number) {
  if (viewportAspect > imageAspect) {
    const visibleHeight = imageAspect / viewportAspect;
    texture.repeat.set(1, visibleHeight);
    texture.offset.set(0, (1 - visibleHeight) / 2);
  } else {
    const visibleWidth = viewportAspect / imageAspect;
    texture.repeat.set(visibleWidth, 1);
    texture.offset.set((1 - visibleWidth) / 2, 0);
  }
}
