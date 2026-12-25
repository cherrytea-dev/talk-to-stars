import { describe, expect, it, vi } from "vitest";
import { Matrix4, Mesh, PerspectiveCamera, Texture, Vector3 } from "three/webgpu";
import { highpModelViewMatrix, highpModelNormalViewMatrix } from "three/tsl";
import { cameraRelativePosition, getLocalObjectOrigin } from "./localObjectPrecision";
import { createLensedNeutronStarVisual, createNeutronStarVisual } from "./neutronStarVisual";
import { createXrayBeamVisual } from "./xrayBeamVisual";
import { getNeutronStarRecord } from "../../features/neutron-stars/neutronStarCatalog";
import { FlightLab } from "./FlightLab";
import { DEFAULT_ATLAS_HOST_CHAIN } from "../../features/atlas/atlasHostChain";

import { createAtlasTransition } from "../../features/atlas/atlasLevels";
import type { AtlasScaleFrameRenderSpec } from "./atlasScaleFrameLayer";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";

const radius = 12 / 1e6;
const f32Matrix = (matrix: Matrix4) => new Matrix4().fromArray(Float32Array.from(matrix.elements));

describe("local object precision", () => {
  it("keeps both rotating cone tips attached across a full rotation before GPU float upload", () => {
    const visual = createNeutronStarVisual(radius, getNeutronStarRecord("J0534+2200")!);
    const root = visual.photosphere;
    root.position.set(417.1289, -253.2174, 764.985);
    const camera = new PerspectiveCamera(50);
    camera.position.copy(root.position).add(new Vector3(8 * radius, -4 * radius, 36 * radius));
    camera.lookAt(root.position);
    camera.updateMatrixWorld();
    const beams: Mesh[] = [];
    root.traverse((child) => {
      if (child instanceof Mesh && child.geometry.type === "ConeGeometry") beams.push(child);
    });
    let oldPathGap = 0;
    for (let frame = 0; frame <= 120; frame++) {
      visual.updateNeutronStar(frame / 40, 0, 0, true);
      root.updateMatrixWorld(true);
      const centre = new Vector3().applyMatrix4(
        camera.matrixWorldInverse.clone().multiply(root.matrixWorld),
      );
      for (const beam of beams) {
        const material = Array.isArray(beam.material) ? beam.material[0] : beam.material;
        expect(
          "contextNode" in material && (material.contextNode as { value: object }).value,
        ).toMatchObject({
          modelViewMatrix: highpModelViewMatrix,
          modelNormalViewMatrix: highpModelNormalViewMatrix,
        });
        const tip = new Vector3(0, (radius * 12) / 2, 0);
        const localMatrix = camera.matrixWorldInverse.clone().multiply(beam.matrixWorld);
        const precise = tip.clone().applyMatrix4(f32Matrix(localMatrix));
        expect(precise.distanceTo(centre) / radius).toBeLessThan(0.0001);
        const old = tip
          .clone()
          .applyMatrix4(f32Matrix(beam.matrixWorld))
          .applyMatrix4(f32Matrix(camera.matrixWorldInverse));
        oldPathGap = Math.max(oldPathGap, old.distanceTo(centre) / radius);
      }
    }
    expect(oldPathGap).toBeGreaterThan(0.5);
    for (const material of Object.values(visual.photosphereMaterials))
      expect(material.contextNode?.value).toMatchObject({ modelViewMatrix: highpModelViewMatrix });
  });

  it("holds the magnetic axis on pause and follows an explicit binary spin phase", () => {
    const visual = createNeutronStarVisual(radius, getNeutronStarRecord("J0534+2200")!);
    const axis = (rendererSeconds: number, visualSeconds: number, phase?: number) => {
      visual.updateNeutronStar(rendererSeconds, 0, 0, true, undefined, { visualSeconds, phase });
      return visual.getMagneticAxis(new Vector3());
    };
    const paused = axis(1, 0);
    expect(axis(2, 0)).toEqual(paused);
    expect(axis(3, 0.75).distanceTo(paused)).toBeGreaterThan(0.1);
    expect(axis(4, 0.75, 0)).toEqual(paused);
    expect(axis(5, 0.75, Math.PI).distanceTo(paused)).toBeGreaterThan(0.1);
  });

  it("sizes selection chrome for the lensed limb through close approach and hides the distant lens", () => {
    const sky = new Texture();
    const visual = createLensedNeutronStarVisual(radius, getNeutronStarRecord("J0534+2200")!, sky);
    const camera = new PerspectiveCamera();
    visual.setOpacity(1);
    camera.position.z = radius * 100;
    visual.updateNeutronStar(0, 0, 0, false, camera);
    expect(visual.projectedLimbRadius / radius).toBeCloseTo(1.23, 2);
    camera.position.z = radius * 1.03;
    visual.updateNeutronStar(0, 0, 0, true, camera);
    expect(visual.projectedLimbRadius).toBeGreaterThan(4 * radius);
    expect(visual.backgroundLensVisible).toBe(true);
    visual.setOpacity(0);
    visual.updateNeutronStar(0, 0, 0, true);
    expect(visual.backgroundLensVisible).toBe(false);
    sky.dispose();
  });

  it("briefly blooms only when looking back along an incoming radio beam in Visual", () => {
    const record = getNeutronStarRecord("J0534+2200")!;
    const camera = new PerspectiveCamera(50);
    const visual = createNeutronStarVisual(radius, { ...record, periodSeconds: 120 });
    const root = visual.photosphere;
    visual.setOpacity(1);
    root.position.set(417, -253, 765);
    visual.updateNeutronStar(0, 0, 0, true);
    const beam = root
      .getObjectsByProperty("visible", true)
      .find((node) => node instanceof Mesh && node.geometry.type === "ConeGeometry")!;
    const axis = beam.localToWorld(new Vector3()).sub(root.position).normalize();
    function observe(time: number, sign = 1, radii = 5, lookAway = false, visualMode = true) {
      const offset = axis.clone().multiplyScalar(sign * radius * radii);
      camera.position.copy(root.position).add(offset);
      camera.lookAt(lookAway ? camera.position.clone().add(offset) : root.position);
      return visual.updateNeutronStar(time, 0, 1, visualMode, camera) > 0;
    }
    observe(0, 1, 5, true);
    expect(observe(0.1, 1, 5, true)).toBe(false);
    observe(1);
    expect(observe(1.1)).toBe(true);
    expect(observe(1.6)).toBe(false);
    observe(2, -1, 16);
    expect(observe(2.1, -1, 16)).toBe(false);
    observe(3, -1);
    expect(observe(3.1, -1)).toBe(true);
    expect(observe(3.2, -1, 5, false, false)).toBe(false);
  });

  it("flashes on entry into either system-scale beam when the donor leaves the sight line clear", () => {
    const texture = new Texture();
    const beam = createXrayBeamVisual(texture);
    const source = new Vector3(100, 20, 30),
      axis = new Vector3(1, 0, 0);
    const camera = new PerspectiveCamera(50);
    // The donor is ten units along the negative pole.
    function observe(time: number, x: number, y = 0, visual = true, lookingAway = false) {
      camera.position.copy(source).add(new Vector3(x, y, 0));
      camera.lookAt(lookingAway ? camera.position.clone().add(axis) : source);
      return beam.update(source, axis, axis, camera, 10, 1, 1, visual, time) > 0;
    }
    expect(observe(0, 5)).toBe(false);
    expect(observe(0.1, 5)).toBe(true);
    expect(observe(0.7, 5)).toBe(false);
    observe(0.8, 5, 1);
    observe(0.9, 5);
    expect(observe(1, 5)).toBe(false); // re-entry during cooldown
    observe(2, -5, 1);
    observe(2.1, -5);
    expect(observe(2.2, -5)).toBe(true); // between the source and the donor
    expect(observe(2.3, -15)).toBe(false); // occulted
    observe(4, 5, 0, false);
    expect(observe(4.1, 5, 0, false)).toBe(false);
    observe(6, 5, 0, true, true);
    expect(observe(6.1, 5, 0, true, true)).toBe(false);
    beam.dispose();
    texture.dispose();
  });

  it("preserves tiny camera movements even where origin + camera rounds them away", () => {
    const origin = new Vector3(2e12, -1e12, 1e12);
    const first = new Vector3(0, 0, radius * 36);
    const second = first.clone().add(new Vector3(radius / 1000, 0, 0));
    expect(origin.clone().add(first).equals(origin.clone().add(second))).toBe(true);
    expect(
      cameraRelativePosition(origin, origin, first).distanceTo(
        cameraRelativePosition(origin, origin, second),
      ),
    ).toBeCloseTo(radius / 1000, 15);
  });

  it("keeps clipping bounded while following a catalogue node or waiting for its position", () => {
    const position = new Vector3(1e11, -2e11, 3e11);
    const camera = new PerspectiveCamera();
    camera.position.z = 75;
    const getTargetPosition = vi.fn<() => Vector3 | undefined>();
    const runtimes = new Map();
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      camera,
      originOffset: position,
      atlasLevel: "stellar-system",
      selectedId: "inner-barycentre",
      objectRuntimes: runtimes,
      exoplanetRuntimes: runtimes,
      stellarRuntimes: runtimes,
      galaxyRuntimes: runtimes,
      galacticLandmarkRuntimes: runtimes,
      clusterScaleRuntimes: runtimes,
      getRuntimeStellarSystem: () => undefined,
      getTargetPosition,
    }) as { updateCameraClipping(): void };
    lab.updateCameraClipping();
    const far = camera.far;
    for (let i = 0; i < 120; i++) lab.updateCameraClipping();
    expect(camera.far).toBe(far);
    getTargetPosition.mockReturnValue(position);
    lab.updateCameraClipping();
    expect(camera.near).toBeLessThan(1);
    expect(camera.far).toBe(far);
  });

  it("anchors close small bodies before resolution, without resetting the frame every tick", () => {
    const world = new Vector3(1e11, -2e11, 3e11);
    const origin = world.clone().addScalar(100);
    const camera = world
      .clone()
      .sub(origin)
      .add(new Vector3(0, 0, radius * 36));
    expect(getLocalObjectOrigin(world, radius, origin, camera)?.equals(world)).toBe(true);
    expect(
      getLocalObjectOrigin(world, radius, world, new Vector3(0, 0, radius * 36)),
    ).toBeUndefined();
    expect(
      getLocalObjectOrigin(
        world.clone().add(new Vector3(radius * 8, 0, 0)),
        radius,
        world,
        new Vector3(0, 0, radius * 36),
      ),
    ).toBeUndefined();
    expect(getLocalObjectOrigin(world, radius, origin, new Vector3())).toBeUndefined();
    expect(getLocalObjectOrigin(world, 0, origin, camera)).toBeUndefined();
  });

  it("does not push a remote camera outside a star just because its global coordinates round to the centre", () => {
    const origin = new Vector3(2e12, -1e12, 1e12);
    const position = new Vector3(0, 0, radius * 2);
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      originOffset: origin,
      camera: { position },
      controller: { mode: "flight" },
      solarRuntimeDormant: true,
      exoplanetRuntimes: new Map(),
      galacticLandmarkRuntimes: new Map(),
      stellarRuntimes: new Map([
        ["pulsar", { position: origin.clone(), definition: { neutronStar: {} } }],
      ]),
    }) as { preventCameraInsideObjects(): void };
    lab.preventCameraInsideObjects();
    expect(position.z).toBe(radius * 2);
    position.z = radius / 2;
    lab.preventCameraInsideObjects();
    expect(position.z).toBeCloseTo(radius * 1.03, 14);
  });

  it.each(["overview", "true"])(
    "orders Epsilon Indi scale guides throughout the L2/L3 round trip in %s",
    (scaleMode) => {
      const centre = new Vector3(1e8, -3e7, 4e7);
      const camera = new PerspectiveCamera(60);
      const render = vi.fn<(specs: AtlasScaleFrameRenderSpec[]) => void>();
      let progress = 0;
      const lab = Object.assign(Object.create(FlightLab.prototype), {
        camera,
        scaleMode,
        originOffset: centre,
        container: { clientHeight: 800 },
        hostChain: DEFAULT_ATLAS_HOST_CHAIN,
        scaleIndicatorsRoot: { visible: true },
        syncScaleIndicatorsVisibility: () => {},
        getActiveAtlasTransition: () =>
          progress > 0 && progress < 1 ? createAtlasTransition("solar", "stellar", progress) : null,
        getAtlasScaleFrameHost: (level: string) => ({
          position: centre,
          label: level === "solar" ? "Epsilon Indi" : "Solar neighbourhood",
        }),
        getAtlasScaleFrameObjectRadius: () => 0,
        atlasScaleFrameLayer: { update: render },
      });
      const sample = (index: number) => {
        progress = index / 20;
        lab.atlasLevel = progress < 0.5 ? "solar" : "stellar";
        camera.position.z = 1000 * AU_DISPLAY_UNITS * 2 ** (index / 2);
        lab.updateAtlasScaleFrame();
        const specs = render.mock.lastCall![0];
        expect(specs.length).toBeGreaterThan(0);
        expect(specs.every((s) => s.anchor.equals(centre))).toBe(true);
        if (specs.length === 2) {
          expect(specs[1].size).toBeGreaterThan(specs[0].size);
          if (progress > 0 && progress < 1) {
            expect(specs[0].label).toContain("Epsilon Indi");
            expect(specs[1].label).toContain("Solar neighbourhood");
          }
        }
        return specs.reduce((a, b) => (a.opacity >= b.opacity ? a : b)).size;
      };
      const indices = Array.from({ length: 21 }, (_, i) => i);
      const outward = indices.map(sample);
      expect(outward).toEqual([...outward].sort((a, b) => a - b));
      expect(indices.reverse().map(sample)).toEqual(outward.reverse());
    },
  );

  it("keeps scale-frame size and opacity stable without reconstructing the absolute camera", () => {
    const origin = new Vector3(2e12, -1e12, 1e12);
    const camera = { position: new Vector3(), fov: 50 };
    const lab = Object.assign(Object.create(FlightLab.prototype), {
      originOffset: origin,
      camera,
      container: { clientHeight: 760 },
      scaleMode: "true",
      getAtlasScaleFrameObjectRadius: () => 0,
      hostChain: DEFAULT_ATLAS_HOST_CHAIN,
    }) as { getDominantAtlasScaleStep(level: string, anchor: Vector3): unknown };
    const samples = Array.from({ length: 24 }, (_, frame) => {
      const angle = (frame * Math.PI) / 12;
      camera.position.set(Math.sin(angle) * radius * 36, 0, Math.cos(angle) * radius * 36);
      return lab.getDominantAtlasScaleStep("body", origin);
    });
    for (const sample of samples) {
      expect(sample).toEqual(samples[0]);
    }
  });

  it.each(["pulsar", "black-hole"])(
    "rebases to a %s once, then retains sub-global-ULP camera motion",
    (kind) => {
      const world = new Vector3(2e12, -1e12, 1e12);
      const origin = world.clone().addScalar(1);
      const camera = new Vector3(-1, -1, -1 + radius * 36);
      let rebases = 0;
      const lab = Object.assign(Object.create(FlightLab.prototype), {
        selectedId: "pulsar",
        originOffset: origin,
        camera: { position: camera },
        stellarRuntimes: new Map(
          kind === "pulsar"
            ? [["pulsar", { position: world, definition: { neutronStar: {} } }]]
            : [],
        ),
        objectRuntimes: new Map(),
        exoplanetRuntimes: new Map(),
        galacticLandmarkRuntimes: new Map(
          kind === "black-hole"
            ? [["pulsar", { position: world, definition: { blackHole: {}, physicalRadiusKm: 12 } }]]
            : [],
        ),
        controller: {
          rebase(shift: Vector3) {
            rebases++;
            camera.sub(shift);
          },
        },
        syncSceneToOrigin() {},
        updateSelectionRing() {},
      }) as { rebaseIfNeeded(): void };
      lab.rebaseIfNeeded();
      expect(origin.equals(world)).toBe(true);
      expect(camera.z).toBeCloseTo(radius * 36, 14);
      for (let frame = 0; frame < 120; frame++) {
        camera.x += radius / 1000;
        lab.rebaseIfNeeded();
      }
      expect(rebases).toBe(1);
      expect(camera.x).toBeCloseTo((radius * 120) / 1000, 14);
    },
  );
});
