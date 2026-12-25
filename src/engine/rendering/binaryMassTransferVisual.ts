import type { ResolvedStarVisual } from "./resolvedStarVisual";
import { Group, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three/webgpu";
import type { BinaryMassTransfer } from "../../features/compact-objects/binaryMassTransfer";
import { orientCataloguedOrbitPoint } from "../../features/stellar/cataloguedTopologyMotion";
import type { MaterializedCataloguedStellarSystem } from "../../features/stellar/cataloguedStellarSystemTypes";
import { getEstimatedStellarRadiusDisplayUnits } from "../../features/stellar/stellarCatalog";

import { createBinaryFlowSurface } from "./binaryFlowSurface";
import { AU_DISPLAY_UNITS, DISPLAY_UNIT_KM } from "../../features/solar/solarUnits";
const DAY_MS = 86_400_000;

class TransferCloud {
  readonly mesh = new Group();
  readonly surface: ReturnType<typeof createBinaryFlowSurface>;
  private readonly x = new Vector3();
  private readonly y = new Vector3();
  private readonly z = new Vector3();
  private readonly point = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly inverseFrame = new Quaternion();

  constructor(
    readonly relation: BinaryMassTransfer,
    private readonly normal: Vector3,
    private readonly radius: number,
    private readonly horizon: number,
    private readonly star?: Pick<ResolvedStarVisual, "photosphere" | "samplePhotosphere">,
  ) {
    const separation = relation.separationAu * AU_DISPLAY_UNITS;
    this.surface = createBinaryFlowSurface(
      relation,
      radius / separation,
      horizon / separation,
      this.star?.samplePhotosphere,
    );
    this.mesh.add(this.surface.group);
    this.mesh.visible = false;
  }

  update(
    positions: ReadonlyMap<string, Vector3> | undefined,
    origin: Vector3,
    camera: PerspectiveCamera,
    height: number,
    timeMs: number,
  ) {
    const donor = positions?.get(this.relation.donorNodeId),
      accretor = positions?.get(this.relation.accretorNodeId);
    this.mesh.visible = false;
    if (!donor || !accretor) return;
    const separation = this.x.subVectors(accretor, donor).length();
    if (!(separation > this.radius && this.radius > 0)) return;
    this.mesh.position.copy(donor).sub(origin);
    const distance = this.point
      .copy(this.mesh.position)
      .addScaledVector(this.x, 0.5)
      .distanceTo(camera.position);
    const pixels =
      (height * separation) /
      (2 * Math.max(camera.near, distance) * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    this.x.normalize();
    this.z.crossVectors(this.x, this.normal).normalize();
    this.y.crossVectors(this.z, this.x);
    this.mesh.quaternion.setFromRotationMatrix(this.matrix.makeBasis(this.x, this.y, this.z));
    const photosphere = this.star?.photosphere;
    if (photosphere && this.relation.mechanism === "roche-overflow")
      photosphere.quaternion.copy(this.mesh.quaternion);
    const disk = this.surface.diskFrame;
    disk.medium.rs.value = this.horizon / separation;
    if (photosphere) {
      this.inverseFrame.copy(photosphere.quaternion).invert().multiply(this.mesh.quaternion);
      disk.medium.pairToStar.value.setFromMatrix4(
        this.matrix.makeRotationFromQuaternion(this.inverseFrame),
      );
    }
    disk.x.value.copy(this.x);
    disk.y.value.copy(this.y);
    disk.z.value.copy(this.z);
    this.mesh.scale.setScalar(separation);
    const weight = MathUtils.smoothstep(pixels, 10, 45);
    if (weight <= 0) return;
    this.mesh.visible = true;
    this.surface.opacity.value = weight;
    const orbit = timeMs / (this.relation.periodDays * DAY_MS);
    this.surface.phase.value = MathUtils.euclideanModulo(orbit, 1);
    this.inverseFrame.copy(this.mesh.quaternion).invert();
    this.point
      .copy(camera.position)
      .sub(this.mesh.position)
      .applyQuaternion(this.inverseFrame)
      .divideScalar(separation);
    this.surface.volume.setEye(this.point);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.surface.dispose();
  }
}

/** Owns GPU resources only for the local host. Topology nodes drive both display modes. */
export class BinaryMassTransferLayer {
  private active?: MaterializedCataloguedStellarSystem;
  private clouds: TransferCloud[] = [];

  diskFrame(accretorId: string) {
    return this.clouds.find((c) => c.relation.accretorId === accretorId)?.surface.diskFrame;
  }

  visibleDiskWeight(accretorId: string) {
    const cloud = this.clouds.find((c) => c.relation.accretorId === accretorId && c.mesh.visible);
    return cloud?.surface.opacity.value ?? 0;
  }

  bind(
    parent: Group,
    system: MaterializedCataloguedStellarSystem | undefined,
    donorVisual?: (
      id: string,
    ) => Pick<ResolvedStarVisual, "photosphere" | "samplePhotosphere"> | undefined,
  ) {
    if (this.active !== system) {
      this.dispose();
      this.active = system;
      if (!system?.massTransfers) return;
      for (const relation of system.massTransfers) {
        const donor = system.stars.find((star) => star.id === relation.donorId);
        const geometry = system.topology.orbits.find(
          (o) => o.orbiterId === relation.donorNodeId,
        )?.geometry;
        if (!donor || geometry?.kind !== "keplerian" || geometry.referenceFrame === "observer-sky")
          continue;
        const a = orientCataloguedOrbitPoint(geometry, 1, 0);
        const b = orientCataloguedOrbitPoint(geometry, 0, 1);
        const normal = new Vector3(a.xAu, a.yAu, a.zAu)
          .cross(new Vector3(b.xAu, b.yAu, b.zAu))
          .normalize();
        const horizon = system.landmarks?.find(
          (h) => h.id === relation.accretorId,
        )?.physicalRadiusKm;
        if (!horizon) continue;
        const cloud = new TransferCloud(
          relation,
          normal,
          getEstimatedStellarRadiusDisplayUnits(donor),
          horizon / DISPLAY_UNIT_KM,
          donorVisual?.(relation.donorId),
        );
        this.clouds.push(cloud);
        parent.add(cloud.mesh);
      }
    }
  }

  update(
    parent: Group,
    system: MaterializedCataloguedStellarSystem | undefined,
    positions: ReadonlyMap<string, Vector3> | undefined,
    origin: Vector3,
    camera: PerspectiveCamera,
    height: number,
    timeMs: number,
    donorVisual?: (
      id: string,
    ) => Pick<ResolvedStarVisual, "photosphere" | "samplePhotosphere"> | undefined,
  ) {
    this.bind(parent, system, donorVisual);
    for (const cloud of this.clouds) cloud.update(positions, origin, camera, height, timeMs);
  }

  dispose() {
    this.clouds.forEach((cloud) => cloud.dispose());
    this.clouds = [];
    this.active = undefined;
  }
}
