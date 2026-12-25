import { describe, expect, it } from "vitest";
import { Group, Mesh, PerspectiveCamera, Vector3 } from "three/webgpu";
import {
  materializeCompactBinarySystem,
  searchCompactBinarySystems,
} from "../../features/compact-objects/compactBinarySystems";
import { evaluateCataloguedTopologyOffsets } from "../../features/stellar/cataloguedTopologyMotion";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";
import { loadBinaryDensity } from "../../features/compact-objects/binaryFlowData";
import { innerLagrangePoint } from "../../features/compact-objects/rocheGeometry";
import { getEstimatedStellarRadiusDisplayUnits } from "../../features/stellar/stellarCatalog";
import { BinaryMassTransferLayer } from "./binaryMassTransferVisual";

function systemFor(name: string) {
  const [entry] = searchCompactBinarySystems(name);
  return materializeCompactBinarySystem(entry.id)!;
}

describe("binary mass transfer in the materialized scene", () => {
  it.each([
    ["V404 Cygni", "roche-overflow"],
    ["XTE J1118+480", "roche-overflow"],
    ["Cygnus X-1", "focused-wind"],
  ])(
    "binds %s to its measured inner membership and renders a reproducible local flow",
    async (name, mechanism) => {
      const system = systemFor(name);
      const [edge] = system.massTransfers!;
      expect(edge.mechanism).toBe(mechanism);
      expect(edge.source.url).toMatch(/^https:/);
      expect(edge.donorId).toBe(system.stars.find((s) => s.id.endsWith(":donor"))?.id);
      expect(edge.accretorId).toBe(system.landmarks?.[0].id);
      expect(edge.centreNodeId).toBe("inner-barycentre");
      const layer = new BinaryMassTransferLayer();
      const parent = new Group();
      const camera = new PerspectiveCamera(45, 1, 0.001, 1e4);
      const origin = new Vector3(1e11, -1e11, 1e11);
      const positions = new Map(
        [...evaluateCataloguedTopologyOffsets(system.topology, 0)].map(
          ([id, p]) =>
            [
              id,
              new Vector3(p.xAu, p.yAu, p.zAu).multiplyScalar(AU_DISPLAY_UNITS).add(origin),
            ] as const,
        ),
      );
      const donor = positions.get(edge.donorNodeId)!;
      const accretor = positions.get(edge.accretorNodeId)!;
      camera.position.copy(donor).sub(origin);
      camera.position.z += donor.distanceTo(accretor) * 3;
      const update = (t: number) => layer.update(parent, system, positions, origin, camera, 800, t);
      update(0);
      const field = await loadBinaryDensity(edge.mechanism);
      update(0);
      const mesh = parent.children[0];
      expect(mesh.visible).toBe(true);
      expect(mesh.position.toArray()).toEqual(donor.clone().sub(origin).toArray());
      mesh.updateMatrixWorld();
      expect(
        mesh.localToWorld(new Vector3(1, 0, 0)).distanceTo(accretor.clone().sub(origin)),
      ).toBeLessThan(1e-8);
      const disk = mesh.getObjectByName("Inner disk continuation") as Mesh;
      const frame = layer.diskFrame(edge.accretorId)!;
      const profile = disk.geometry.getAttribute("position");
      let min = Infinity,
        max = 0;
      for (let i = 0; i < profile.count; i++) {
        const r = Math.hypot(profile.getX(i), profile.getZ(i)) * frame.outerRs;
        min = Math.min(min, r);
        max = Math.max(max, r);
      }
      expect(min).toBeCloseTo(frame.innerRs, 5);
      expect(frame.innerRs).toBe(3);
      expect(max / frame.outerRs).toBeCloseTo(1, 6);
      const gas = mesh.getObjectByName("Simulated gas density") as Mesh;
      expect(gas.visible).toBe(true);
      const span = gas.scale.x / (field.upper[0] - field.lower[0]);
      const originX = gas.position.x - (span * (field.lower[0] + field.upper[0])) / 2;
      expect(originX).toBeCloseTo(1);
      const launch =
        mechanism === "focused-wind"
          ? getEstimatedStellarRadiusDisplayUnits(
              system.stars.find((s) => s.id === edge.donorId)!,
            ) /
            (edge.separationAu * AU_DISPLAY_UNITS)
          : innerLagrangePoint(edge.donorToAccretorMassRatio);
      expect(originX - span).toBeCloseTo(launch);
      expect(field.particles).toBe(mechanism === "focused-wind" ? 582509 : 25000);
      expect(field.data.some((v) => v > 200)).toBe(true);
      expect(field.data.some((v) => v === 0)).toBe(true);
      expect(layer.visibleDiskWeight(edge.accretorId)).toBe(1);
      update(edge.periodDays * 86400000 * 0.3);
      expect(layer.diskFrame(edge.accretorId)).toBe(frame);
      camera.position.copy(accretor).sub(origin);
      update(0);
      expect(mesh.visible).toBe(true);
      expect(layer.diskFrame(edge.accretorId)).toBe(frame);
      camera.position.z += 1e8;
      update(0);
      expect(mesh.visible).toBe(false);
      layer.update(parent, undefined, undefined, origin, camera, 800, 0);
      expect(parent.children).toHaveLength(0);
    },
  );

  it("requires pair-specific evidence even for a known accreting black hole", () => {
    expect(systemFor("LMC X-1").massTransfers).toBeUndefined();
    expect(systemFor("Gaia BH1").massTransfers).toBeUndefined();
  });
});
