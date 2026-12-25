import { Group, PerspectiveCamera, Quaternion, Texture, Vector3 } from "three/webgpu";
import { materializeCompactBinarySystem } from "../../features/compact-objects/compactBinarySystems";
import { rocheSurface } from "../../features/compact-objects/rocheGeometry";
import { AU_DISPLAY_UNITS, DISPLAY_UNIT_KM } from "../../features/solar/solarUnits";
import {
  getEstimatedStellarRadiusDisplayUnits,
  getStellarSurfaceColor,
} from "../../features/stellar/stellarCatalog";
import { BinaryMassTransferLayer } from "./binaryMassTransferVisual";
import { createResolvedStarVisual } from "./resolvedStarVisual";
import { createBlackHoleVisual } from "./blackHoleVisual";
import { BINARY_DISK_LENS_EXTENT_RS, getBlackHoleLod } from "./blackHoleLod";

export type FlowView = "oblique" | "top" | "edge" | "inner" | "conjunction";

export function createBinaryFlowStudy(systemId: string, surface: Texture, sky: Texture) {
  const system = materializeCompactBinarySystem(systemId)!;
  const relation = system.massTransfers![0];
  const donor = system.stars.find((s) => s.id === relation.donorId)!;
  const hole = system.landmarks!.find((h) => h.id === relation.accretorId)!;
  const radius = hole.physicalRadiusKm! / DISPLAY_UNIT_KM;
  const separation = relation.separationAu * AU_DISPLAY_UNITS;
  const root = new Group();
  const layer = new BinaryMassTransferLayer();
  const star = createResolvedStarVisual({
    surface,
    seed: donor.sourceId,
    tint: getStellarSurfaceColor(donor, true),
    temperatureKelvin: donor.temperatureKelvin,
    radius: getEstimatedStellarRadiusDisplayUnits(donor),
    surfaceRadiusFactor: donor.rocheFigure ? rocheSurface(donor.rocheFigure.massRatio) : undefined,
    effects: { spiculeLength: 0.014 },
    segments: 80,
  });
  star.setOpacity(1);
  const from = new Vector3(-0.63 * separation, 0, 0),
    to = new Vector3(0.37 * separation, 0, 0);
  star.photosphere.position.copy(from);
  star.corona.position.copy(from);
  const positions = new Map([
    [relation.donorNodeId, from],
    [relation.accretorNodeId, to],
  ]);
  const origin = new Vector3(),
    offset = new Vector3();
  // Materialize the very same disk before binding its close-view ray integrator.
  layer.bind(root, system, () => star);
  const lens = createBlackHoleVisual(sky, {
    radius,
    orientation: new Quaternion(),
    extentRs: BINARY_DISK_LENS_EXTENT_RS,
    binaryDisk: layer.diskFrame(relation.accretorId)!,
  });
  lens.mesh.position.copy(to);
  root.add(star.photosphere, star.corona, lens.mesh);
  let orbit = 0;
  return {
    root,
    separation,
    radius,
    to,
    update(camera: PerspectiveCamera, height: number, elapsed: number) {
      orbit = (orbit + elapsed / 22) % 1;
      const near = Math.max(
        radius * 0.05,
        Math.min(camera.position.distanceTo(from), camera.position.distanceTo(to)) / 2000,
      );
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      layer.update(
        root,
        system,
        positions,
        origin,
        camera,
        height,
        orbit * relation.periodDays * 86400000,
      );
      offset.subVectors(camera.position, to);
      const lod = getBlackHoleLod(offset.length(), radius, camera.fov, height);
      lens.mesh.visible = lod.resolvedOpacity > 0.001;
      lens.setOpacity(lod.resolvedOpacity);
      if (lens.mesh.visible) lens.update(camera, elapsed, 0, offset);
    },
    dispose() {
      root.removeFromParent();
      layer.dispose();
      lens.dispose();
      star.photosphere.geometry.dispose();
      star.photosphereMaterials.fade.dispose();
      star.photosphereMaterials.opaque.dispose();
      star.spicules.geometry.dispose();
      star.spicules.material.dispose();
      for (const sprite of [star.corona, star.distantGlow]) {
        sprite.material.map?.dispose();
        sprite.material.dispose();
      }
    },
  };
}
