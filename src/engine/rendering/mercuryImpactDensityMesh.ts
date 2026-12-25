import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  Mesh,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  TextureLoader,
  type Vector3,
} from "three";

import {
  impactSnapshotInterval,
  interpolateMercuryImpactPositions,
  mercuryImpactReplayHours,
  mercuryImpactReplayProgress,
  type MercuryImpactRun,
} from "../../features/solar/mercuryImpactPhysics";
import {
  impactTimelineAtSolver,
  impactTimeline,
  MERCURY_FILM_DURATION_MS,
} from "../../features/solar/mercuryImpactEvolution";
import { SOLAR_VISUALS } from "../../features/solar/solarVisualCatalog";
import {
  impactCrustReference,
  impactDensityGrid,
  impactParticleVolumes,
  type ImpactDensityInput,
} from "./mercuryImpactDensityField";
import type { ImpactDensityRequest, ImpactDensityResponse } from "./mercuryImpactDensityWorker";
import { createImpactDensityMaterial } from "./mercuryImpactMaterials";

export type ImpactDensityStatus = "idle" | "building" | "ready" | "error";

interface PendingFrame extends ImpactDensityInput {
  hours: number;
  anchors?: DensityAnchors;
}

interface ApproachBody {
  center: Vector3;
  radius: number;
}

interface DensityAnchor {
  center: Vector3;
  velocity: Vector3;
}

type DensityAnchors = readonly [DensityAnchor, DensityAnchor];

export function alignImpactDensityBody(
  currentCenter: Vector3, sampledCenter: Vector3, velocity: Vector3, age: number, offset: Vector3,
) {
  return offset.subVectors(currentCenter, sampledCenter).addScaledVector(velocity, -age);
}

export class MercuryImpactDensityMesh {
  readonly mesh: Mesh<BufferGeometry, ReturnType<typeof createImpactDensityMaterial>>;
  readonly previousLiveMesh?: MercuryImpactDensityMesh["mesh"];
  private readonly worker: Worker;
  private readonly textures;
  private readonly motionTexture?: DataTexture;
  private readonly motionPixels?: Float32Array<ArrayBuffer>;
  private readonly liveReconstructionInput?: ImpactDensityInput;
  private running?: { id: number; hours: number; anchors?: DensityAnchors; startedAt: number };
  private next?: PendingFrame;
  private displayedAnchors?: DensityAnchors;
  private previous?: {
    geometry: BufferGeometry;
    hours: number;
    forwardSpan: number;
    anchors?: DensityAnchors;
  };
  private currentHours = Infinity;
  private displayedHours = -Infinity;
  private displayedSpan = 0;
  private displayedForwardSpan = 0;
  private liveBlendStarted = -Infinity;
  private liveBuildTime = 0;
  private keepForwardSurface = false;
  private frameId = 0;
  private status: ImpactDensityStatus = "idle";
  private pendingMaps: number;
  private disposed = false;

  constructor(
    private readonly run: MercuryImpactRun,
    private readonly invalidate: () => void,
    private readonly onStatus: (status: ImpactDensityStatus) => void,
    private readonly replayFrameWindow?: (hours: number, snapshotSpan: number) => number,
    liveMotion = false,
  ) {
    if (!run.masses) throw new Error("Missing SPH masses for the density mesh");
    const layered = run.metadata.version >= 4;
    this.pendingMaps = layered ? 2 : 0;
    this.mesh = new Mesh(
      new BufferGeometry(),
      createImpactDensityMaterial(layered, run.metadata.version === 5, liveMotion),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.worker = new Worker(new URL("./mercuryImpactDensityWorker.ts", import.meta.url), {
      type: "module",
    });
    this.worker.addEventListener("message", this.receive);
    this.worker.addEventListener("error", this.fail);
    this.worker.postMessage({
      kind: "initialize",
      materials: run.material,
      volumes: impactParticleVolumes(run.masses, run.material, layered),
      ...impactDensityGrid(run.metadata),
      crustReference: layered
        ? impactCrustReference(run.positions, run.material, run.masses, liveMotion)
        : undefined,
      trackMotion: liveMotion ? "weighted" : Boolean(replayFrameWindow),
    } satisfies ImpactDensityRequest);
    const { uniforms } = this.mesh.material;
    if (liveMotion) {
      const width = 256;
      const height = Math.ceil(run.metadata.particleCount / width);
      this.liveReconstructionInput = {
        positions: new Float32Array(run.metadata.particleCount * 3),
        heat: new Float32Array(run.metadata.particleCount),
      };
      this.motionPixels = new Float32Array(width * height * 4);
      this.motionTexture = new DataTexture(this.motionPixels, width, height, RGBAFormat, FloatType);
      uniforms.motionParticles.value = this.motionTexture;
      uniforms.motionTextureSize.value.set(width, height);
      const previousMaterial = createImpactDensityMaterial(layered, true, true);
      previousMaterial.uniforms = { ...uniforms, liveMeshPrevious: { value: true } };
      this.previousLiveMesh = new Mesh(this.mesh.geometry, previousMaterial);
      this.previousLiveMesh.frustumCulled = false;
      this.previousLiveMesh.visible = false;
    }
    const loader = new TextureLoader();
    this.textures = layered
      ? (["venus", "mercury"] as const).map((body) => {
          const uniform = body === "venus" ? uniforms.venusCrustReady : uniforms.mercuryCrustReady;
          const settle = (ready: boolean) => {
            if (this.disposed) return;
            uniform.value = Number(ready);
            this.pendingMaps--;
            this.updatePose();
            this.invalidate();
          };
          const texture = loader.load(
            SOLAR_VISUALS[body].surface!.textureUrl,
            () => settle(true),
            undefined,
            () => settle(false),
          );
          texture.colorSpace = SRGBColorSpace;
          texture.wrapS = RepeatWrapping;
          uniforms[body === "venus" ? "venusCrustMap" : "mercuryCrustMap"].value = texture;
          return texture;
        })
      : [];
  }

  update(
    hours: number,
    input: ImpactDensityInput,
    approach?: { amount: number; venus: ApproachBody; mercury: ApproachBody },
    keepForwardSurface = false,
    anchors?: DensityAnchors,
  ) {
    if (this.status === "error") return;
    this.keepForwardSurface = keepForwardSurface;
    this.currentHours = hours;
    if (this.previousLiveMesh?.visible && !keepForwardSurface &&
      !this.canTransportLiveSurface(this.previous?.hours ?? Infinity)) this.discardPrevious();
    const { uniforms } = this.mesh.material;
    if (this.motionPixels && this.motionTexture) {
      const { positions, heat } = input;
      for (let particle = 0; particle < heat.length; particle++) {
        const source = particle * 3;
        const target = particle * 4;
        this.motionPixels[target] = positions[source];
        this.motionPixels[target + 1] = positions[source + 1];
        this.motionPixels[target + 2] = positions[source + 2];
        this.motionPixels[target + 3] = heat[particle];
      }
      this.motionTexture.needsUpdate = true;
    }
    uniforms.approachCoat.value = approach?.amount ?? 0;
    if (approach) {
      const { venus, mercury } = approach;
      uniforms.approachVenus.value.set(
        venus.center.x,
        venus.center.y,
        venus.center.z,
        venus.radius,
      );
      uniforms.approachMercury.value.set(
        mercury.center.x,
        mercury.center.y,
        mercury.center.z,
        mercury.radius,
      );
    }
    this.updatePose();
    if (hours === this.displayedHours) {
      this.next = undefined;
      return;
    }
    if (hours === this.running?.hours) {
      this.next = undefined;
      return;
    }
    // The main-thread interpolation buffers contain the latest frame. The
    // worker's structured clone snapshots them when it is ready for more work.
    const snapshot = ({ center, velocity }: DensityAnchor) => ({
      center: center.clone(), velocity: velocity.clone(),
    });
    this.next = { hours, ...input, anchors: anchors && [snapshot(anchors[0]), snapshot(anchors[1])] };
    this.sendNext();
  }

  get previousGeometry() {
    return this.previous?.geometry;
  }

  updateLiveTransition() {
    if (!this.previousLiveMesh?.visible) return false;
    const t = Math.min(1, (performance.now() - this.liveBlendStarted) / 160);
    this.mesh.material.uniforms.liveMeshBlend.value = t * t * (3 - 2 * t);
    if (t === 1) this.discardPrevious();
    return true;
  }

  timeOffset(previous = false) {
    const frame = previous ? this.previous : undefined;
    return frame
      ? Math.min(this.currentHours - frame.hours, frame.forwardSpan)
      : Number(this.mesh.material.uniforms.meshTimeOffset.value);
  }

  bodyAdvection(index: 0 | 1, current: Vector3, sampled: Vector3, offset: Vector3, previous = false) {
    const anchor = (previous ? this.previous?.anchors : this.displayedAnchors)?.[index];
    sampled.copy(anchor?.center ?? current);
    if (anchor) {
      alignImpactDensityBody(current, sampled, anchor.velocity, this.timeOffset(previous), offset);
    } else offset.set(0, 0, 0);
  }

  limitPlaybackHours(requested: number) {
    if (this.status === "error" || !Number.isFinite(this.currentHours)) return requested;
    if (this.waitingForMaps()) return this.currentHours;
    // The fine Visual Lab mesh follows live particle positions between contour
    // builds. Wait for the first exact surface, not for each subsequent build.
    if (this.motionTexture) return this.mesh.visible ? requested : this.currentHours;
    return Math.max(
      this.currentHours,
      Math.min(requested, this.displayedHours + this.displayedForwardSpan),
    );
  }

  hide() {
    this.currentHours = Infinity;
    this.next = undefined;
    this.mesh.visible = false;
    this.discardPrevious();
  }

  dispose() {
    this.disposed = true;
    this.worker.terminate();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.discardPrevious();
    this.mesh.material.dispose();
    this.previousLiveMesh?.removeFromParent();
    this.previousLiveMesh?.material.dispose();
    this.textures.forEach((texture) => texture.dispose());
    this.motionTexture?.dispose();
  }

  private sendNext() {
    if (this.running || !this.next) return;
    const { hours, anchors, ...input } = this.next;
    this.next = undefined;
    let sampleHours = hours;
    let sample = input;
    if (this.liveReconstructionInput && this.keepForwardSurface && this.liveBuildTime > 0) {
      // Fit a contour partway through the time the worker is expected to spend
      // on it. The shader still moves the mesh with the current SPH positions.
      const progress = this.filmProgressAtHours(hours);
      const lead = Math.min(280, this.liveBuildTime * 0.65) / MERCURY_FILM_DURATION_MS;
      const future = impactTimeline(this.run, progress + lead).solver;
      sampleHours = mercuryImpactReplayHours(this.run, future);
      sample = this.liveReconstructionInput;
      interpolateMercuryImpactPositions(this.run, future, sample.positions, sample.heat, undefined, true);
    }
    if (sampleHours === this.displayedHours) return;
    const id = ++this.frameId;
    this.running = { id, hours: sampleHours, anchors, startedAt: performance.now() };
    this.worker.postMessage({ kind: "frame", id, ...sample } satisfies ImpactDensityRequest);
  }

  private receive = ({ data }: MessageEvent<ImpactDensityResponse>) => {
    if (data.kind === "error") {
      this.fail();
      return;
    }
    if (data.kind !== "geometry" || this.running?.id !== data.id) return;
    const { hours, anchors, startedAt } = this.running;
    this.running = undefined;
    if (this.liveReconstructionInput) {
      const duration = performance.now() - startedAt;
      this.liveBuildTime = this.liveBuildTime ? 0.8 * this.liveBuildTime + 0.2 * duration : duration;
    }
    const { span } = impactSnapshotInterval(this.run.metadata, hours);
    const forwardSpan = Math.max(span, this.replayFrameWindow?.(hours, span) ?? 0);
    const age = this.currentHours - hours;
    const withinWindow = age >= -span - 1e-8 &&
      (age <= forwardSpan + 1e-8 || (this.keepForwardSurface && Number.isFinite(age)));
    const acceptableLiveFrame = (withinWindow || this.canTransportLiveSurface(hours)) &&
      (this.keepForwardSurface || this.liveFrameDistance(hours) <= this.liveFrameDistance(this.displayedHours));
    if (this.motionTexture ? acceptableLiveFrame : withinWindow) {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(data.positions, 3));
      geometry.setAttribute("normal", new BufferAttribute(data.normals, 3));
      geometry.setAttribute("surfaceState", new BufferAttribute(data.state, 3));
      geometry.setAttribute("surfaceVelocity", new BufferAttribute(data.velocity, 3));
      if (data.skin) geometry.setAttribute("crustSkin", new BufferAttribute(data.skin, 4));
      if (data.mercurySkin) geometry.setAttribute("mercurySkin", new BufferAttribute(data.mercurySkin, 3));
      if (data.motionSecondary) geometry.setAttribute("surfaceMotionSecondary", new BufferAttribute(data.motionSecondary, 4));
      if (data.motionBinding && data.motionOrigin) {
        geometry.setAttribute("surfaceMotionBinding", new BufferAttribute(data.motionBinding, 3));
        geometry.setAttribute("surfaceMotionOrigin", new BufferAttribute(data.motionOrigin, data.motionSecondary ? 4 : 3));
      }
      this.discardPrevious();
      const advanceAtlasSurface = this.replayFrameWindow && this.keepForwardSurface && this.displayedHours < hours;
      const mergeLiveSurface = this.previousLiveMesh &&
        (this.keepForwardSurface || this.canTransportLiveSurface(this.displayedHours));
      if (this.mesh.visible && (advanceAtlasSurface || mergeLiveSurface)) {
        this.previous = {
          geometry: this.mesh.geometry,
          hours: this.displayedHours,
          forwardSpan: this.displayedForwardSpan,
          anchors: this.displayedAnchors,
        };
        if (this.previousLiveMesh) {
          this.previousLiveMesh.geometry = this.mesh.geometry;
          this.previousLiveMesh.visible = true;
          this.mesh.material.uniforms.liveMeshBlend.value = 0;
          this.liveBlendStarted = performance.now();
        }
      } else this.mesh.geometry.dispose();
      this.mesh.geometry = geometry;
      this.displayedHours = hours;
      this.displayedAnchors = anchors;
      this.displayedSpan = span;
      this.displayedForwardSpan = forwardSpan;
      this.updatePose();
      this.invalidate();
    }
    this.sendNext();
  };

  private fail = () => {
    this.worker.terminate();
    this.next = undefined;
    this.running = undefined;
    this.mesh.visible = false;
    this.discardPrevious();
    this.setStatus("error");
    this.invalidate();
  };

  private discardPrevious() {
    this.previous?.geometry.dispose();
    this.previous = undefined;
    if (this.previousLiveMesh) {
      this.previousLiveMesh.visible = false;
      this.mesh.material.uniforms.liveMeshBlend.value = 1;
    }
  }

  private updatePose() {
    const age = this.currentHours - this.displayedHours;
    const forwardSurface = this.keepForwardSurface && Number.isFinite(age);
    const withinWindow = age >= -this.displayedSpan - 1e-8 &&
      (age <= this.displayedForwardSpan + 1e-8 || forwardSurface);
    this.mesh.visible =
      this.status !== "error" &&
      !this.waitingForMaps() &&
      (withinWindow || this.canTransportLiveSurface(this.displayedHours));
    if (this.mesh.visible)
      this.mesh.material.uniforms.meshTimeOffset.value = Math.min(age, this.displayedForwardSpan);
    if (this.status !== "error" && Number.isFinite(this.currentHours)) {
      this.setStatus(this.mesh.visible ? "ready" : "building");
    }
  }

  private canTransportLiveSurface(sample: number) {
    // Nearby scrubs keep their fitted surface. Distant jumps wait for fresh geometry.
    return this.motionTexture !== undefined &&
      this.liveFrameDistance(sample) <= 800 / MERCURY_FILM_DURATION_MS;
  }

  private liveFrameDistance(sample: number) {
    if (!Number.isFinite(sample) || !Number.isFinite(this.currentHours)) return Infinity;
    return Math.abs(this.filmProgressAtHours(this.currentHours) - this.filmProgressAtHours(sample));
  }

  private filmProgressAtHours(hours: number) {
    return impactTimelineAtSolver(this.run, mercuryImpactReplayProgress(this.run, hours));
  }

  private waitingForMaps() {
    return this.pendingMaps > 0 && this.mesh.material.uniforms.approachCoat.value > 0;
  }

  private setStatus(status: ImpactDensityStatus) {
    if (status === this.status) return;
    this.status = status;
    this.onStatus(status);
  }
}
