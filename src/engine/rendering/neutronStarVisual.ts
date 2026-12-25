import { createPulsarReceiverGlare } from "./pulsarReceiverGlare";
import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  DataTexture,
  LinearFilter,
  BackSide,
  MathUtils,
  Matrix3,
  Matrix4,
  type Node,
  Quaternion,
  Vector3,
  type PerspectiveCamera,
  type Texture,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from "three/webgpu";
import {
  color,
  Fn,
  float,
  mix,
  normalView,
  positionGeometry,
  positionLocal,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import {
  NEUTRON_STAR_MODEL,
  type NeutronStarRecord,
} from "../../features/neutron-stars/neutronStarCatalog";
import {
  getNeutronStarFrame,
  shouldShowNeutronStarBeams,
} from "../../features/neutron-stars/neutronStarVisualPolicy";
import {
  getNeutronStarSurfaceStudy,
  NEUTRON_STAR_SURFACE_TINT,
  NEUTRON_STAR_SURFACE_VIEWS,
  type NeutronStarSurfaceBand,
} from "../../features/neutron-stars/neutronStarSurface";
import type { ResolvedStarVisual } from "./resolvedStarVisual";
import { pulsarBeamColumn, pulsarBeamColor } from "./pulsarBeamVolume";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import { getSchwarzschildScales } from "./schwarzschildPhysics";
import { traceSchwarzschildGeodesic } from "./schwarzschildGeodesic";
import { createSchwarzschildLens } from "./schwarzschildLens";

import {
  ATLAS_VISUAL_BEAM_PROFILE,
  BEAM_MAP_SIZE,
  createBeamMap,
  type PulsarBeamProfile,
} from "../../features/neutron-stars/pulsarBeamProfiles";

export function createPulsarBeamTexture(profile: PulsarBeamProfile = ATLAS_VISUAL_BEAM_PROFILE) {
  const map = new DataTexture(createBeamMap(profile), BEAM_MAP_SIZE, BEAM_MAP_SIZE);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export type NeutronStarVisual = Omit<ResolvedStarVisual, "spicules"> & {
  readonly backgroundLensVisible: boolean;
  readonly projectedLimbRadius: number;
  getMagneticAxis(target: Vector3): Vector3;
  updateNeutronStar(
    rendererSeconds: number,
    simulationSeconds: number,
    exposureSeconds: number,
    visual: boolean,
    camera?: PerspectiveCamera,
    options?: { visualSeconds?: number; phase?: number; surfaceBand?: NeutronStarSurfaceBand },
  ): number;
};

/** A disclosed schematic, with no reused solar texture or implied resolved observation. */
export function createNeutronStarVisual(
  radius: number,
  record: NeutronStarRecord,
  beamMap?: Texture,
): NeutronStarVisual {
  return buildNeutronStarVisual(radius, record, undefined, beamMap);
}

export function createLensedNeutronStarVisual(
  radius: number,
  record: NeutronStarRecord,
  sky: Texture,
  beamMap?: Texture,
) {
  return buildNeutronStarVisual(radius, record, sky, beamMap);
}

function buildNeutronStarVisual(
  radius: number,
  record: NeutronStarRecord,
  sky?: Texture,
  beamMap?: Texture,
): NeutronStarVisual {
  const tint = uniform(new Color(NEUTRON_STAR_SURFACE_TINT));
  const study = getNeutronStarSurfaceStudy(record.name);
  const toSpinFrame = uniform(new Matrix3());
  const spinTransform = new Matrix4();
  const opacity = uniform(0);
  const massSolar = record.compactMassSolar ?? NEUTRON_STAR_MODEL.representativeMassSolar;
  const radiusRs =
    NEUTRON_STAR_MODEL.representativeRadiusKm /
    getSchwarzschildScales(massSolar).schwarzschildRadiusKm;
  const rs = radius / radiusRs;
  const cameraRs = uniform(new Vector3(0, 0, 100 * radiusRs));
  const apparentScale = uniform(1);
  let projectedLimbRadius = radius;
  const magneticPole = uniform(new Vector3(0, 1, 0));
  const spotContrast = uniform(0);
  const spotEdge = uniform(NEUTRON_STAR_SURFACE_VIEWS.optical.edgeRadians);
  const lens = sky
    ? createSchwarzschildLens(
        sky,
        {
          radius: rs,
          orientation: new Quaternion(),
          extentRs: Math.max(14, 4 * radiusRs),
        },
        {
          boundaryRs: radiusRs,
          lensing: float(1),
          background: float(1),
          exposure: float(1),
          transparentBoundary: true,
        },
      )
    : undefined;

  const surfaceColor = Fn(() => {
    const geometricNormal = positionGeometry.div(radius).normalize();
    const normal = geometricNormal.toVar();
    const emissionCos = normalView.z.abs().toVar();
    if (lens) {
      const ray = geometricNormal.mul(radiusRs).mul(apparentScale).sub(cameraRs).normalize();
      traceSchwarzschildGeodesic(cameraRs, ray, float(1), radiusRs, (hitNormal, impact) => {
        normal.assign(hitNormal);
        const emissionSin = impact.mul(Math.sqrt(1 - 1 / radiusRs) / radiusRs);
        emissionCos.assign(float(1).sub(emissionSin.pow(2)).max(0).sqrt());
      });
    }
    const surfaceNormal = toSpinFrame.mul(normal).normalize();
    const inclination = MathUtils.degToRad(NEUTRON_STAR_MODEL.magneticObliquityDegrees);
    const pole = vec3(-Math.sin(inclination), Math.cos(inclination), 0);
    const spots = study
      ? softCap(surfaceNormal, study.spot, spotEdge).max(
          softCap(surfaceNormal, study.crescent, spotEdge).mul(
            softCap(surfaceNormal, study.cutout, spotEdge).oneMinus(),
          ),
        )
      : smoothstep(0.9, 0.995, surfaceNormal.dot(pole).abs()).mul(0.55);
    const limb = emissionCos.pow(0.45).mul(0.32).add(0.68);
    return mix(tint.mul(0.78), color("#ffffff"), spots.mul(spotContrast)).mul(limb);
  })();
  // Draw the star after its background capture. Depth on the resolved disk
  // still occludes the rear radio cone and other geometry drawn afterward.
  const opaque = applyLocalObjectPrecision(
    new MeshBasicNodeMaterial({ transparent: Boolean(lens), toneMapped: false }),
  );
  const fade = applyLocalObjectPrecision(
    new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
  );
  for (const material of [fade, opaque]) {
    material.colorNode = surfaceColor;
    if (lens) material.positionNode = positionGeometry.mul(apparentScale);
  }
  fade.opacityNode = opacity;
  const photosphere = new Mesh(new SphereGeometry(radius, 48, 32), fade);
  photosphere.userData.visualModel = NEUTRON_STAR_MODEL.id;
  if (lens) {
    photosphere.add(lens.mesh);
    lens.mesh.visible = false;
    photosphere.renderOrder = lens.mesh.renderOrder + 1;
    // Bound the largest apparent disk (a distant static observer).
    photosphere.geometry.computeBoundingSphere();
    photosphere.geometry.boundingSphere!.radius = radius / Math.sqrt(1 - 1 / radiusRs);
  }
  const spin = new Group();
  // World-fixed illustrative pole; the camera must never steer the magnetic axis.
  spin.rotation.set(0.5, 0, 0.35);
  photosphere.add(spin);
  spin.updateMatrix();
  const sweep = new Group();
  spin.add(sweep);
  const magnetic = new Group();
  magnetic.rotation.z = (NEUTRON_STAR_MODEL.magneticObliquityDegrees * Math.PI) / 180;
  sweep.add(magnetic);
  const visualProfile = beamMap ?? createPulsarBeamTexture();
  const useVisualProfile = uniform(true);
  const beamWeight = uniform(0);
  const envelopeWeight = uniform(0);
  const length = radius * NEUTRON_STAR_MODEL.beamLengthRadii;
  const beamAngle = MathUtils.degToRad(NEUTRON_STAR_MODEL.beamHalfAngleDegrees);
  const obliquity = magnetic.rotation.z;
  const makeCone = (envelope: boolean) => {
    const slope = Math.tan(envelope ? obliquity + beamAngle : beamAngle);
    const material = applyLocalObjectPrecision(
      new MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    material.colorNode = pulsarBeamColor();
    material.opacityNode = pulsarBeamColumn({
      farWall: positionLocal.div(length).sub(vec3(0, 0.5, 0)),
      worldLength: length,
      slope,
      beamMap: visualProfile,
      visual: useVisualProfile,
      envelope: envelope
        ? { innerSlope: Math.tan(obliquity - beamAngle), peakSlope: Math.tan(obliquity) }
        : undefined,
    })
      .mul(envelope ? envelopeWeight : beamWeight)
      .mul(opacity)
      .mul(envelope ? 0.16 : 1.7)
      .clamp(0, 0.65);
    const mesh = new Mesh(new ConeGeometry(slope * length, length, 96), material);
    if (lens) mesh.renderOrder = photosphere.renderOrder + 1;
    mesh.position.y = -length / 2;
    mesh.visible = false;
    return mesh;
  };
  const beams: Mesh[] = [],
    envelopes: Mesh[] = [];
  for (const sign of [-1, 1]) {
    for (const isEnvelope of [false, true]) {
      const pole = new Group();
      if (sign > 0) pole.rotation.z = Math.PI;
      (isEnvelope ? spin : magnetic).add(pole);
      const cone = makeCone(isEnvelope);
      pole.add(cone);
      (isEnvelope ? envelopes : beams).push(cone);
    }
  }

  const receiver = createPulsarReceiverGlare();
  const toCamera = new Vector3();
  const orientation = new Quaternion();
  function getMagneticAxis(target: Vector3) {
    return target.set(0, 1, 0).applyQuaternion(magnetic.getWorldQuaternion(orientation));
  }
  // Shared stellar code can enable these placeholders when the remnant resolves.
  // Invisible light must never occlude its companion, beams or orbit guides.
  const corona = new Sprite(new SpriteMaterial({ visible: false, depthWrite: false }));
  const distantGlow = new Sprite(new SpriteMaterial({ visible: false, depthWrite: false }));
  corona.visible = distantGlow.visible = false;
  return {
    photosphere,
    get projectedLimbRadius() {
      return projectedLimbRadius;
    },
    get backgroundLensVisible() {
      return Boolean(photosphere.visible && lens?.mesh.visible && opacity.value > 0);
    },
    photosphereMaterials: { fade, opaque },
    getMagneticAxis,
    corona,
    distantGlow,
    setTint(value) {
      tint.value.set(value);
    },
    // The procedural compact-remnant model is canonical in both display modes.
    setSurface() {},
    setEffects() {},
    setOpacity(value) {
      opacity.value = value;
      photosphere.material = value >= 0.85 ? opaque : fade;
    },
    setDistantGlow() {
      distantGlow.visible = false;
    },
    updateNeutronStar(
      rendererSeconds,
      simulationSeconds,
      exposureSeconds,
      visual,
      camera,
      options,
    ) {
      const state = getNeutronStarFrame(
        record.periodSeconds,
        visual,
        options?.visualSeconds ?? rendererSeconds,
        simulationSeconds,
        exposureSeconds,
      );
      sweep.rotation.y = options?.phase ?? state.phase;
      useVisualProfile.value = visual;
      getMagneticAxis(magneticPole.value);
      sweep.updateMatrix();
      toSpinFrame.value
        .setFromMatrix4(spinTransform.multiplyMatrices(spin.matrix, sweep.matrix))
        .transpose();
      const surface =
        NEUTRON_STAR_SURFACE_VIEWS[study ? (options?.surfaceBand ?? "optical") : "optical"];
      spotContrast.value = surface.contrast * (1 - state.envelopeWeight);
      spotEdge.value = surface.edgeRadians;
      if (lens) {
        lens.mesh.visible = Boolean(camera) && opacity.value > 0;
        lens.setOpacity(lens.mesh.visible ? opacity.value : 0);
        if (camera && lens.mesh.visible) {
          photosphere.getWorldPosition(toCamera).negate().add(camera.position);
          cameraRs.value.copy(toCamera).divideScalar(rs);
          // Tangential surface rays fix the apparent angular radius at this observer.
          apparentScale.value = Math.sqrt(
            (1 - 1 / Math.max(radiusRs, cameraRs.value.length())) / (1 - 1 / radiusRs),
          );
          // The selection ring is a plane through the centre. Project the sphere's
          // silhouette onto that plane so the pulse clears the limb even on approach.
          const apparentRadius = radius * apparentScale.value;
          const angularSine = apparentRadius / Math.max(toCamera.length(), radius);
          projectedLimbRadius = apparentRadius / Math.sqrt(Math.max(1e-6, 1 - angularSine ** 2));
          lens.update(camera, 0, toCamera);
        }
      }
      const enabled = record.catalogue?.radioBeams ?? shouldShowNeutronStarBeams(record.typeCodes);
      beamWeight.value = enabled ? state.beamWeight : 0;
      envelopeWeight.value = enabled ? state.envelopeWeight : 0;
      for (const beam of beams) beam.visible = beamWeight.value > 0;
      for (const envelope of envelopes) envelope.visible = envelopeWeight.value > 0;

      if (!camera || !visual || !beamWeight.value) {
        receiver.reset();
        return 0;
      }
      photosphere.getWorldPosition(toCamera).negate().add(camera.position);
      return (
        opacity.value *
        receiver.update(
          rendererSeconds,
          camera,
          toCamera,
          magneticPole.value,
          length,
          beamAngle,
          radius,
        )
      );
    },
    disposeDetachedPhotosphereMaterial() {
      if (!beamMap) visualProfile.dispose();
      (photosphere.material === opaque ? fade : opaque).dispose();
    },
  };
}

/** A softened spherical cap evaluated at the ray's surface intersection. */
function softCap(
  normal: Node<"vec3">,
  cap: { colatitude: number; longitude: number; radius: number },
  edge: Node<"float">,
) {
  const direction = new Vector3().setFromSphericalCoords(1, cap.colatitude, cap.longitude);
  return smoothstep(
    edge.add(cap.radius).cos(),
    edge.sub(cap.radius).cos(),
    normal.dot(vec3(direction)),
  );
}
