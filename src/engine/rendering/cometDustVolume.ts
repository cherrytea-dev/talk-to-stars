import {
  NormalBlending,
  Camera,
  CanvasTexture,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";

/** Camera-facing, overlapping dust sheets with positions sampled throughout a 3D cloud. */
export class CometDustVolume {
  readonly root = new Group();
  private readonly texture: CanvasTexture;
  private readonly material: MeshBasicMaterial;
  private readonly geometry = new PlaneGeometry(1, 1);
  private readonly mesh: InstancedMesh;
  private readonly point = new Vector3();
  private readonly scale = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly parentQuaternion = new Quaternion();
  private readonly matrix = new Matrix4();
  private readonly count = 900;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.42)");
    gradient.addColorStop(0.25, "rgba(255,255,255,0.22)");
    gradient.addColorStop(0.65, "rgba(255,255,255,0.04)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    this.texture = new CanvasTexture(canvas);
    this.material = new MeshBasicMaterial({
      color: "#c6c0b4",
      map: this.texture,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: NormalBlending,
      toneMapped: false,
    });
    this.mesh = new InstancedMesh(this.geometry, this.material, this.count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  update(positions: Float32Array, camera: Camera, size: number, opacity: number) {
    const samples = positions.length / 3;
    const count = Math.min(samples, this.count);
    this.mesh.count = count;
    this.material.opacity = opacity;
    camera.getWorldQuaternion(this.quaternion);
    this.root.getWorldQuaternion(this.parentQuaternion).invert();
    this.quaternion.premultiply(this.parentQuaternion);
    for (let i = 0; i < count; i++) {
      const index = Math.floor((i * samples) / count) * 3;
      this.point.fromArray(positions, index);
      const sizeVariation = 0.65 + ((i * 73) % 97) / 140;
      this.scale.setScalar(size * sizeVariation);
      this.matrix.compose(this.point, this.quaternion, this.scale);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.mesh.dispose();
  }
}
