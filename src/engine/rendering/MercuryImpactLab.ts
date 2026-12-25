import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  MathUtils,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import {
  impactFilmShot,
  impactTimeline,
  impactTimelineAtSolver,
  MERCURY_FILM_DURATION_MS,
} from "../../features/solar/mercuryImpactEvolution";
import type {
  ImpactParticleDisplay,
  ImpactParticleFocus,
  MercuryImpactRun,
} from "../../features/solar/mercuryImpactPhysics";
import {
  mercuryImpactReplayHours,
  mercuryImpactReplayProgress,
} from "../../features/solar/mercuryImpactPhysics";
import { MercuryImpactEjecta } from "./mercuryImpactEjecta";
import { MercuryImpactDensityMesh, type ImpactDensityStatus } from "./mercuryImpactDensityMesh";
import {
  MercuryImpactEvolutionScene,
  type ImpactRadiusComparison,
} from "./mercuryImpactEvolutionScene";
import { createImpactSurfaceMaterial } from "./mercuryImpactMaterials";
import { createMercuryImpactFrame, sampleMercuryImpact } from "./mercuryImpactModel";
import { MercuryImpactParticles } from "./mercuryImpactParticles";

export type MercuryImpactView = "reference" | "orbit";
export type MercuryImpactPlayback = Pick<
  MercuryImpactLab,
  "setView" | "setPlaying" | "setPhysicalRun" | "setParticleView" | "seek" | "dispose"
  | "getFittedScale" | "setComparisonScale"
>;
const REPLAY_DURATION_MS = 18_000;

function createImpactGlow() {
  const mesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: { energy: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 glowUV;
        void main() {
          glowUV = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float energy;
        varying vec2 glowUV;
        void main() {
          vec2 centered = 2.0 * glowUV - 1.0;
          float radius = length(centered);
          float broad = exp(-7.3 * radius * radius) * (1.0 - smoothstep(0.65, 1.0, radius));
          float hot = exp(-72.0 * radius * radius);
          vec3 color = mix(vec3(0.48,0.077,0.012), vec3(1.0,0.68,0.35), hot);
          gl_FragColor = vec4(color, energy * (broad * 0.24 + hot * 0.86));
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  mesh.renderOrder = 19;
  return mesh;
}

function createDistantStars() {
  const positions = new Float32Array(530 * 3);
  const intensity = new Float32Array(positions.length);
  for (let i = 0; i < 530; i++) {
    const z = 2 * ((0.173 + i * 0.31830988) % 1) - 1;
    const angle = i * 2.39996323;
    const radial = Math.sqrt(1 - z * z);
    positions[i * 3] = 81 * radial * Math.cos(angle);
    positions[i * 3 + 1] = 81 * radial * Math.sin(angle);
    positions[i * 3 + 2] = 81 * z;
    const brightness = 0.022 + 0.06 * ((i * 0.713) % 1) ** 2.3;
    intensity.set([0.72 * brightness, 0.8 * brightness, brightness], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(intensity, 3));
  return new Points(
    geometry,
    new PointsMaterial({ size: 1.05, sizeAttenuation: false, vertexColors: true }),
  );
}

export class MercuryImpactLab {
  private readonly renderer: WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 166);
  private readonly bodyGeometry = new SphereGeometry(1, 104, 72);
  private readonly bodies = [0, 1].map(
    (kind) => new Mesh(this.bodyGeometry, createImpactSurfaceMaterial(kind)),
  );
  private readonly moltenInteriors = [0, 1].map(
    (kind) => new Mesh(this.bodyGeometry, createImpactSurfaceMaterial(kind)),
  );
  private readonly ejecta = new MercuryImpactEjecta();
  private readonly flash = createImpactGlow();
  private readonly stars = createDistantStars();
  private readonly frame = createMercuryImpactFrame();
  private readonly cameraOffset = new Vector3();
  private readonly focusOffset = new Vector3();
  private readonly viewOffset = new Vector3();
  private readonly currentFocus = new Vector3();
  private readonly currentExtent = new Vector3();
  private numericalReplay?: MercuryImpactParticles;
  private physicalRun?: MercuryImpactRun;
  private densityMesh?: MercuryImpactDensityMesh;
  private evolutionScene?: MercuryImpactEvolutionScene;
  private filmShot: ReturnType<typeof impactFilmShot>["kind"] = "solver";
  private follow: ImpactParticleFocus = "all";
  private densityUnavailable = false;
  private closeRemnantView = false;
  private progress = 0;
  private playing = false;
  private previousTime?: number;
  private needsRender = true;
  private fittedScale = 0;
  private comparisonScale?: number;

  constructor(
    private readonly host: HTMLElement,
    private readonly onProgress: (progress: number, elapsed: number) => void,
    private readonly onDensityStatus: (status: ImpactDensityStatus) => void,
    private readonly onRadii: (radii: ImpactRadiusComparison[]) => void,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setClearColor(0x020306);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.host.append(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minZoom = 0.58;
    this.controls.maxZoom = 4;
    this.controls.addEventListener("change", this.invalidate);
    this.scene.add(
      this.stars,
      ...this.bodies,
      ...this.moltenInteriors,
      this.ejecta.root,
      this.flash,
    );
    this.updateScene();
    this.setView("reference");
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  setView(view: MercuryImpactView) {
    // Drop residual orbit damping before snapping back to the source camera.
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    this.controls.enableRotate = view === "orbit";
    this.controls.target.copy(this.currentFocus);
    this.viewOffset.set(view === "orbit" ? 11 : 0, view === "orbit" ? -7 : 0, 25);
    this.camera.position
      .copy(this.currentFocus)
      .add(this.viewOffset.setLength(this.cameraStandOff()));
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.invalidate();
  }

  setPlaying(playing: boolean) {
    const settleSurface = this.playing && !playing && this.physicalRun?.metadata.version === 5;
    this.playing = playing;
    this.previousTime = undefined;
    if (playing && this.progress >= 1) this.seek(0);
    if (!playing) this.renderer.domElement.style.opacity = "1";
    if (settleSurface) {
      this.updateScene();
      this.invalidate();
    }
  }

  setPhysicalRun(run: MercuryImpactRun | null) {
    this.setPlaying(false);
    this.numericalReplay?.dispose();
    this.densityMesh?.dispose();
    this.evolutionScene?.dispose();
    this.onRadii([]);
    this.densityMesh = undefined;
    this.evolutionScene =
      run && run.metadata.version >= 4
        ? new MercuryImpactEvolutionScene(
            run,
            () => {
              if (this.evolutionScene?.root.visible) this.updateScene();
              this.invalidate();
            },
            this.onRadii,
          )
        : undefined;
    if (this.evolutionScene) this.scene.add(this.evolutionScene.root);
    this.densityUnavailable = false;
    this.onDensityStatus("idle");
    this.physicalRun = run ?? undefined;
    this.numericalReplay = run ? new MercuryImpactParticles(run, run.metadata.version === 5) : undefined;
    this.closeRemnantView = false;
    this.follow = "all";
    if (this.numericalReplay)
      this.scene.add(
        this.numericalReplay.points,
        this.numericalReplay.dust,
        this.numericalReplay.captureTrails,
      );
    this.seek(0);
  }

  setParticleView(display: ImpactParticleDisplay, focus: ImpactParticleFocus) {
    if (!this.numericalReplay) return;
    this.follow = focus;
    this.numericalReplay.setDisplay(display);
    if (
      display === "density" &&
      this.physicalRun &&
      !this.densityMesh &&
      !this.densityUnavailable
    ) {
      try {
        this.densityMesh = new MercuryImpactDensityMesh(
          this.physicalRun,
          this.invalidate,
          this.onDensityStatus,
          undefined,
          this.physicalRun.metadata.version === 5,
        );
        this.scene.add(this.densityMesh.mesh);
        if (this.densityMesh.previousLiveMesh) this.scene.add(this.densityMesh.previousLiveMesh);
      } catch {
        this.densityUnavailable = true;
        this.onDensityStatus("error");
      }
    }
    if (this.numericalReplay.setFocus(focus)) this.camera.zoom = 1;
    this.closeRemnantView = focus === "largest" || focus === "second";
    this.updateScene();
    this.invalidate();
  }

  seek(progress: number, elapsed = 0, followingClock = false) {
    this.progress = MathUtils.clamp(progress, 0, 1);
    this.updateScene(elapsed, followingClock);
    this.invalidate();
    this.onProgress(this.progress, elapsed);
  }

  getFittedScale() {
    return this.fittedScale;
  }

  setComparisonScale(scale?: number) {
    if (this.comparisonScale === scale) return;
    this.comparisonScale = scale;
    this.controls.enableZoom = scale === undefined;
    if (scale !== undefined) this.camera.zoom = 1;
    this.updateFrustum();
    this.invalidate();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.bodyGeometry.dispose();
    this.bodies.forEach((body) => body.material.dispose());
    this.moltenInteriors.forEach((body) => body.material.dispose());
    this.ejecta.dispose();
    this.numericalReplay?.dispose();
    this.densityMesh?.dispose();
    this.evolutionScene?.dispose();
    this.flash.geometry.dispose();
    this.flash.material.dispose();
    this.stars.geometry.dispose();
    this.stars.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private updateScene(elapsed = 0, followingClock = false) {
    const { frame, progress } = this;
    const calculation = this.numericalReplay;
    if (calculation && this.physicalRun) {
      const { solver, evolution } = impactTimeline(this.physicalRun, progress);
      const shot = impactFilmShot(evolution);
      this.renderer.domElement.style.opacity = this.playing ? String(shot.opacity) : "1";
      if (shot.kind !== "solver" && this.evolutionScene) {
        const sameShot = this.evolutionScene.root.visible && this.filmShot === shot.kind;
        this.filmShot = shot.kind;
        calculation.points.visible = false;
        calculation.dust.visible = false;
        calculation.captureTrails.visible = false;
        this.densityMesh?.hide();
        this.bodies.forEach((body) => (body.visible = false));
        this.moltenInteriors.forEach((body) => (body.visible = false));
        this.ejecta.root.visible = false;
        this.flash.visible = false;
        this.evolutionScene.update(
          shot.cooling,
          this.follow,
          shot.observations,
          shot.kind === "debris" ? shot.debris : undefined,
        );
        this.frameCamera(
          this.evolutionScene.focus,
          this.evolutionScene.halfExtent,
          sameShot ? elapsed : 0,
        );
        return;
      }
      const returningFromComparison = this.evolutionScene?.root.visible;
      if (this.evolutionScene) this.evolutionScene.root.visible = false;
      calculation.update(solver);
      const density = calculation.densityFrame();
      if (density) {
        const { hours, approach, ...input } = density;
        const continuous = followingClock || this.physicalRun.metadata.version === 5;
        this.densityMesh?.update(hours, input, approach, continuous && elapsed > 0);
      } else this.densityMesh?.hide();
      this.frameCamera(
        calculation.focus,
        calculation.halfExtent,
        returningFromComparison ? 0 : elapsed,
      );
      this.bodies.forEach((mesh, i) => {
        const body = calculation.surfaces[i];
        mesh.visible = body.visibility > 0;
        if (!mesh.visible) return;
        mesh.position.copy(body.center);
        mesh.scale.setScalar(body.radius);
        mesh.rotation.set(0, 0, 0);
        const uniforms = mesh.material.uniforms;
        uniforms.pace.value = 0.305 + body.breakup * 0.12;
        uniforms.breakup.value = body.breakup;
        uniforms.visibility.value = body.visibility;
        uniforms.useContactDirection.value = 1;
        uniforms.contactDirection.value.copy(body.contactDirection);
        uniforms.surfaceTint.value.copy(body.tint);
        uniforms.tintStrength.value = body.tintStrength;
        uniforms.assembly.value = body.assembly;
        uniforms.cooling.value = body.cooling;
        uniforms.deformation.value.copy(body.deformation);
        uniforms.captureSites.value = body.captureSites;
        uniforms.shock.value = body.shock;
        uniforms.aftermath.value = body.heat;
      });
      this.moltenInteriors.forEach((mesh, i) => {
        const body = calculation.surfaces[i];
        const glow =
          MathUtils.smoothstep(body.assembly, 0.12, 0.4) *
          (1 - MathUtils.smoothstep(body.assembly, 0.85, 1));
        mesh.visible = glow > 0;
        if (!mesh.visible) return;
        mesh.position.copy(body.center);
        mesh.scale.setScalar(body.radius * (0.76 + 0.17 * body.assembly));
        mesh.material.uniforms.interiorMelt.value = glow;
        mesh.material.uniforms.aftermath.value = body.heat * 0.48;
      });
      this.ejecta.root.visible = false;
      const flash = calculation.flashEnergy;
      this.flash.visible = flash > 0;
      if (this.flash.visible) {
        this.flash.position.copy(calculation.contactFlash);
        this.flash.position.z += 0.24;
        this.flash.scale.setScalar(1 + flash * 0.79);
        this.flash.material.uniforms.energy.value = 0.87 * flash;
      }
      return;
    }

    this.renderer.domElement.style.opacity = "1";
    sampleMercuryImpact(progress, frame);
    this.frameCamera(frame.focus, frame.halfExtent);
    this.moltenInteriors.forEach((mesh) => {
      mesh.visible = false;
    });

    this.bodies.forEach((mesh, index) => {
      const body = index === 0 ? frame.venus : frame.mercury;
      mesh.position.copy(body.center);
      mesh.scale.copy(body.radii);
      mesh.rotation.z = body.tilt;
      mesh.visible = index === 0 || body.radii.x > 0.034;
      const uniforms = mesh.material.uniforms;
      uniforms.breakup.value = 0;
      uniforms.visibility.value = 1;
      uniforms.useContactDirection.value = 0;
      uniforms.tintStrength.value = 0;
      uniforms.assembly.value = 1;
      uniforms.cooling.value = 0;
      uniforms.deformation.value.set(1, 1);
      uniforms.captureSites.value.forEach((site: Vector4) => site.set(0, 0, 0, 0));
      uniforms.pace.value = progress;
      uniforms.shock.value = frame.shock;
      uniforms.aftermath.value = index === 0 ? frame.wakeEnergy * 1.21 : frame.stripping * 1.5;
    });

    this.ejecta.update(frame, progress);
    const energy =
      MathUtils.smoothstep(progress, 0.305, 0.346) *
      (1 - MathUtils.smoothstep(progress, 0.371, 0.49));
    this.flash.visible = energy > 0;
    this.flash.material.uniforms.energy.value = energy;
    this.flash.position.copy(frame.venus.center).lerp(frame.mercury.center, 0.53);
    this.flash.position.z = 0.4;
    const spread = 1.05 + energy * 0.5;
    this.flash.scale.set(spread, spread, 1);
  }

  private frameCamera(focus: Vector3, extent: Vector3, elapsed = 0) {
    this.focusOffset.copy(focus).sub(this.currentFocus);
    this.camera.position.add(this.focusOffset);
    this.controls.target.copy(focus);
    this.currentFocus.copy(focus);
    // Small changes in which particles lie inside the camera's trimmed bounds
    // should not move the zoom abruptly. A manual seek always snaps to its frame.
    this.currentExtent.lerp(extent, elapsed ? 1 - Math.exp(-elapsed / 85) : 1);
    this.cameraOffset.copy(this.camera.position).sub(focus);
    if (this.cameraOffset.lengthSq() > 0) {
      this.camera.position.copy(focus).add(this.cameraOffset.setLength(this.cameraStandOff()));
    }
    this.updateFrustum();
  }

  private cameraStandOff() {
    return this.numericalReplay ? Math.max(25, 1.5 * this.currentExtent.length()) : 25;
  }

  private updateFrustum() {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const aspect = width / height;
    const evolution = this.evolutionScene?.root.visible;
    const padding = evolution ? 0.19 : this.closeRemnantView ? 0.25 : 0.5;
    const fittedHalfHeight = Math.max(
      this.closeRemnantView ? 0.62 : evolution ? 1.24 : 2,
      (this.currentExtent.x * 1.14 + padding) / aspect,
      this.currentExtent.y * 1.13 + padding,
      this.numericalReplay ? this.currentExtent.z * 1.05 + padding : 0,
    );
    this.fittedScale = fittedHalfHeight / height;
    const halfHeight = this.comparisonScale === undefined
      ? fittedHalfHeight
      : Math.max(fittedHalfHeight, this.comparisonScale * height);
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.far = Math.max(166, this.cameraStandOff() + 2 * this.currentExtent.length() + 30);
    this.camera.updateProjectionMatrix();
  }

  private resize = () => {
    this.renderer.setSize(this.host.clientWidth, this.host.clientHeight, false);
    this.updateFrustum();
    this.invalidate();
  };

  private invalidate = () => {
    this.needsRender = true;
  };

  private render = () => {
    if (this.comparisonScale !== undefined) {
      this.renderer.domElement.dataset.filmProgress = this.progress.toFixed(7);
    }
    this.flash.quaternion.copy(this.camera.quaternion);
    const pixelsPerUnit = this.host.clientHeight / (this.camera.top - this.camera.bottom);
    this.ejecta.setPixelScale(pixelsPerUnit * this.camera.zoom * this.renderer.getPixelRatio());
    this.numericalReplay?.setPixelScale(
      pixelsPerUnit * this.camera.zoom,
      this.renderer.getPixelRatio(),
    );
    this.evolutionScene?.setRenderView(
      this.camera.quaternion,
      pixelsPerUnit * this.camera.zoom * this.renderer.getPixelRatio(),
    );
    this.renderer.render(this.scene, this.camera);
  };

  private tick = (time: number) => {
    if (this.playing) {
      const elapsed = Math.min(96, time - (this.previousTime ?? time));
      this.previousTime = time;
      if (elapsed > 0) {
        const fallback =
          MathUtils.smoothstep(this.progress, 0.54, 0.64) *
          (1 - MathUtils.smoothstep(this.progress, 0.76, 0.9));
        const duration =
          this.physicalRun && this.physicalRun.metadata.version >= 4
            ? MERCURY_FILM_DURATION_MS
            : this.numericalReplay
              ? MathUtils.lerp(65_000, 16_000, MathUtils.smoothstep(this.progress, 0.11, 0.25)) +
                27_000 * fallback
              : REPLAY_DURATION_MS;
        const target = Math.min(1, this.progress + elapsed / duration);
        let progress = target;
        if (this.physicalRun && this.densityMesh) {
          const hours = mercuryImpactReplayHours(
            this.physicalRun,
            impactTimeline(this.physicalRun, target).solver,
          );
          const allowed = this.densityMesh.limitPlaybackHours(hours);
          if (allowed < hours)
            progress = impactTimelineAtSolver(
              this.physicalRun,
              mercuryImpactReplayProgress(this.physicalRun, allowed),
            );
        }
        if (progress > this.progress + 1e-9) this.seek(progress, elapsed);
        if (this.progress >= 1) this.setPlaying(false);
      }
    }
    this.controls.update();
    if (this.densityMesh?.updateLiveTransition()) this.needsRender = true;
    if (this.needsRender) {
      this.needsRender = false;
      this.render();
    }
  };
}
