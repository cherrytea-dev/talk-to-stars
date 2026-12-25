import {
  CubeTexture,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Node,
  type PerspectiveCamera,
  type Texture,
} from "three/webgpu";
import {
  atan,
  Break,
  context,
  cubeTexture,
  Discard,
  exp,
  float,
  Fn,
  highpModelViewMatrix,
  If,
  length,
  max,
  normalize,
  positionGeometry,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
  viewportTexture,
} from "three/tsl";
import { createGaiaSkyQuaternion } from "../../features/solar/solarVisualCatalog";
import { traceSchwarzschildGeodesic, type SchwarzschildSegment } from "./schwarzschildGeodesic";

export interface RayTransferRegion {
  /** All contributors are inside this shell, in Schwarzschild radii. */
  nearRs: Node<"float">;
  farRs: Node<"float">;
  integrate(
    start: Node<"vec3">,
    end: Node<"vec3">,
    light: Node<"vec3">,
    transmission: Node<"float">,
  ): void;
}

export interface SchwarzschildWorldFrame {
  /** One Schwarzschild radius in scene units. */
  radius: number;
  orientation: Quaternion;
  extentRs: number;
}

export function createSchwarzschildLens(
  sky: Texture,
  world: SchwarzschildWorldFrame | undefined,
  optics: {
    lensing: Node<"float">;
    background: Node<"float">;
    boundaryRs: number;
    transparentBoundary?: boolean;
    occludeCapturedRays?: boolean;
    /** Sample the opaque photosphere at crossings of this plane through the accretor. */
    diskNormal?: Node<"vec3">;
    medium?: RayTransferRegion;
    exposure: Node<"float">;
    integrate?: (
      segment: SchwarzschildSegment,
      previous: Node<"vec3">,
      emitted: Node<"vec3">,
      transmission: Node<"float">,
    ) => void;
  },
) {
  const origin = uniform(new Vector3());
  const right = uniform(new Vector3(1, 0, 0));
  const up = uniform(new Vector3(0, 1, 0));
  const forward = uniform(new Vector3(0, 0, -1));
  const aspect = uniform(1);
  const tangent = uniform(0.45);
  const inset = uniform(0);
  const resolvedOpacity = uniform(1);
  const projection = uniform(new Matrix4());
  const patchExtent = uniform(world?.extentRs ?? 1);
  const inverseOrientation = world?.orientation.clone().invert() ?? new Quaternion();
  // A fixed environment captured at the lens can cover every exit direction.
  // A screen capture alone has a hard rectangular boundary against a bright volume.
  const environment = sky instanceof CubeTexture && world ? sky : undefined;
  const backdrop = world && !optics.diskNormal && !environment ? viewportTexture() : null;
  const inverseSky = uniform(
    new Matrix3().setFromMatrix4(
      // Inverse rotation into the exact same Gaia sky frame as Visual Lab.
      new Matrix4()
        .makeRotationFromQuaternion(createGaiaSkyQuaternion().invert())
        .multiply(new Matrix4().makeRotationFromQuaternion(world?.orientation ?? new Quaternion())),
    ),
  );
  const material = new MeshBasicNodeMaterial({
    depthTest: Boolean(world) && !optics.diskNormal,
    transparent: Boolean(world),
    depthWrite: false,
    toneMapped: false,
  });
  // A stellar horizon is far smaller than the remaining floating-origin offset.
  // Compose model-view in CPU doubles before uploading: multiplying the two
  // float32 matrices on the GPU makes the entire patch jump during an orbit.
  if (world) material.contextNode = context({ modelViewMatrix: highpModelViewMatrix });
  if (!world) material.vertexNode = vec4(positionGeometry.xy, 0, 1);
  const worldRay = (screen: Node<"vec2">) =>
    normalize(
      origin
        .negate()
        .add(right.mul(screen.x.mul(patchExtent)))
        .add(up.mul(screen.y.mul(patchExtent))),
    );
  material.outputNode = Fn(() => {
    const screen = uv().mul(2).sub(1);
    const ray = world
      ? worldRay(screen)
      : normalize(
          forward
            .add(right.mul(screen.x.add(inset).mul(aspect).mul(tangent)))
            .add(up.mul(screen.y.mul(tangent))),
        );
    const emitted = vec3(0).toVar();
    const transmission = float(1).toVar();
    const lastPosition = origin.toVar();
    const { integrate, medium } = optics;
    const { escaped, exitDirection } = traceSchwarzschildGeodesic(
      origin,
      ray,
      optics.lensing,
      optics.boundaryRs,
      undefined,
      integrate
        ? (segment) => {
            integrate(segment, lastPosition, emitted, transmission);
            lastPosition.assign(segment.p);
            If(transmission.lessThan(0.005), () => {
              Break();
            });
          }
        : undefined,
      optics.diskNormal,
      medium && {
        nearRs: medium.nearRs,
        farRs: medium.farRs,
        visit: (from, to) => {
          medium.integrate(from, to, emitted, transmission);
          If(transmission.lessThan(0.005), () => {
            Break();
          });
        },
      },
    );
    if (environment && world) {
      const axes = uniform(
        new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(world.orientation)),
      );
      const light = cubeTexture(environment, axes.mul(exitDirection)).level(float(0)).rgb;
      const edge = float(1).sub(smoothstep(0.74, 1, length(screen)));
      const result = vec3(1)
        .sub(exp(emitted.mul(optics.exposure).negate()))
        .add(light.mul(optics.background).mul(transmission).mul(escaped));
      return vec4(result, edge.mul(resolvedOpacity).mul(optics.transparentBoundary ? escaped : 1));
    }
    const skyDirection = normalize(inverseSky.mul(exitDirection));
    const skyUv = vec2(
      atan(skyDirection.z, skyDirection.x.negate())
        .div(Math.PI * 2)
        .fract(),
      skyDirection.y.clamp(-1, 1).asin().div(Math.PI).add(0.5),
    );
    // Explicit level avoids derivatives in divergent geodesic branches on either backend.
    const skyLight = texture(sky)
      .sample(skyUv)
      .level(float(0))
      .rgb.mul(0.065)
      .mul(optics.background);
    if (world && optics.diskNormal) {
      const edge = float(1).sub(smoothstep(0.78, 1, length(screen)));
      return vec4(emitted.add(skyLight.mul(escaped).mul(transmission)), edge.mul(resolvedOpacity));
    }
    if (world && backdrop) {
      // Reproject the escaping geodesic into the current Atlas framebuffer.
      // Screen-space data cannot recover scenery outside the viewport; the
      // same inertial Gaia sky supplies that explicitly approximate fallback.
      const clip = projection.mul(
        vec4(
          exitDirection.dot(right),
          exitDirection.dot(up),
          exitDirection.dot(forward).negate(),
          0,
        ),
      );
      const lensUv = clip.xy.div(max(clip.w, 0.00001)).mul(vec2(0.5, -0.5)).add(0.5);
      const onScreen = clip.w
        .greaterThan(0)
        .and(lensUv.x.greaterThan(0))
        .and(lensUv.x.lessThan(1))
        .and(lensUv.y.greaterThan(0))
        .and(lensUv.y.lessThan(1));
      const lensed = onScreen.select(backdrop.sample(lensUv).level(float(0)).rgb, skyLight);
      const emission = vec3(1).sub(exp(emitted.mul(optics.exposure).negate()));
      const result = emission.add(lensed.mul(transmission).mul(escaped));
      // Fade only the weak-field edge of the local patch; there is no square
      // background replacement and no change to the rest of the Atlas scene.
      const edge = float(1).sub(smoothstep(0.74, 1, length(screen)));
      return vec4(result, edge.mul(resolvedOpacity).mul(optics.transparentBoundary ? escaped : 1));
    }
    const radiance = emitted.mul(optics.exposure).add(skyLight.mul(escaped).mul(transmission));
    const mapped = vec3(1).sub(exp(radiance.negate()));
    return vec4(mapped, 1);
  })();
  if (backdrop) material.addEventListener("dispose", () => backdrop.value.dispose());
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = Boolean(world);
  mesh.renderOrder = world ? 9 : 50;
  if (world) mesh.scale.setScalar(world.radius * world.extentRs);
  mesh.name = "Schwarzschild null-geodesic volume";
  // The colour patch cannot write depth: its outer, lensed pixels are not
  // opaque geometry. Write depth separately, after that patch, only along
  // rays captured by the black hole. The finite-observer capture cone uses
  // the same local ray and gravitational lapse as the geodesic integrator.
  // This leaves foreground geometry and the entire exterior of the shadow
  // untouched, including guides in the later unlensed overlay pass.
  const shadowMaterial =
    world && optics.occludeCapturedRays
      ? new MeshBasicNodeMaterial({
          colorWrite: false,
          depthTest: true,
          depthWrite: true,
          transparent: true,
          toneMapped: false,
        })
      : undefined;
  const shadow = shadowMaterial && new Mesh(mesh.geometry, shadowMaterial);
  if (shadow && shadowMaterial) {
    shadowMaterial.contextNode = context({ modelViewMatrix: highpModelViewMatrix });
    shadowMaterial.outputNode = Fn(() => {
      const ray = worldRay(uv().mul(2).sub(1));
      const r = length(origin);
      const transverse = ray.cross(origin);
      const lapse = float(1).sub(optics.lensing.div(r));
      const criticalSquared = float(27 / 4).mul(optics.lensing.pow(2));
      const insideCone = transverse.dot(transverse).lessThanEqual(criticalSquared.mul(lapse));
      const inward = ray.dot(origin).lessThan(0);
      const captured = r
        .greaterThanEqual(optics.lensing.mul(1.5))
        .select(inward.and(insideCone), inward.or(insideCone.not()));
      // With lensing disabled, the straight ray intersects the actual horizon.
      const straight = inward.and(transverse.dot(transverse).lessThanEqual(optics.boundaryRs ** 2));
      Discard(optics.lensing.greaterThan(0).select(captured, straight).not());
      return vec4(0, 0, 0, 1);
    })();
    shadow.name = "Black-hole shadow depth mask";
    shadow.renderOrder = mesh.renderOrder + 0.1;
    mesh.add(shadow);
  }
  return {
    mesh,
    setOpacity(value: number) {
      // Atlas retains visited stellar models. Release the full-viewport copy on LOD exit.
      if (value === 0 && resolvedOpacity.value > 0) backdrop?.value.dispose();
      resolvedOpacity.value = value;
      if (shadow) shadow.visible = value > 0.001;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      shadowMaterial?.dispose();
    },
    update(camera: PerspectiveCamera, rightInsetFraction: number, cameraOffset?: Vector3) {
      camera.updateMatrixWorld();
      origin.value.copy(cameraOffset ?? camera.position);
      if (world) origin.value.divideScalar(world.radius).applyQuaternion(inverseOrientation);
      right.value.setFromMatrixColumn(camera.matrixWorld, 0);
      up.value.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.getWorldDirection(forward.value);
      if (world) {
        right.value.applyQuaternion(inverseOrientation);
        up.value.applyQuaternion(inverseOrientation);
        forward.value.applyQuaternion(inverseOrientation);
        mesh.quaternion.copy(camera.quaternion);
        projection.value.copy(camera.projectionMatrix);
        if (optics.medium) {
          // In a resolved close-up the disk and donor can occupy the whole
          // frame. Trace to its corners so their images never end at the
          // footprint of the horizon patch. Retain a local footprint while
          // the shadow is unresolved or the observer turns away from it.
          const depth = -origin.value.dot(forward.value);
          let extent = world.extentRs;
          if (depth > 0) {
            const m = camera.projectionMatrix.elements;
            const halfWidth = depth / m[0],
              halfHeight = depth / m[5];
            const dx = Math.abs(origin.value.dot(right.value) + halfWidth * m[8]);
            const dy = Math.abs(origin.value.dot(up.value) + halfHeight * m[9]);
            const offset = Math.max(dx / halfWidth, dy / halfHeight);
            const weight = resolvedOpacity.value * (1 - MathUtils.smoothstep(offset, 1, 2));
            const corner = Math.hypot(dx + halfWidth, dy + halfHeight);
            extent = MathUtils.lerp(extent, Math.max(extent, corner / 0.78), weight);
          }
          patchExtent.value = extent;
          mesh.scale.setScalar(world.radius * extent);
        }
      }
      aspect.value = camera.aspect;
      tangent.value = Math.tan((camera.fov * Math.PI) / 360);
      inset.value = rightInsetFraction;
    },
  };
}
