import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { Line, Mesh, PerspectiveCamera, Sprite, Texture, Vector3 } from "three/webgpu";
import { EVENT_REPLAYS, findEventReplay } from "../../features/replay/eventReplay";
import { applyEventCamera, createEventReplayVisual, eventCameraFit } from "./eventReplayVisual";

vi.mock("./crabNebulaVisual", () => ({ createFlashTexture: () => new Texture() }));

function createActor(id: Parameters<typeof createEventReplayVisual>[0]) {
  const texture = new Texture();
  texture.image = { width: 64, height: 64 };
  return createEventReplayVisual(id, {
    files: findEventReplay(id)?.setting?.files.map(
      (url) => Uint8Array.from(readFileSync("public" + url)).buffer,
    ),
    core: texture,
    halo: texture,
    sky: texture,
    load: () => texture,
  });
}

describe("Atlas event actors", () => {
  it.each(EVENT_REPLAYS)("reproduces the same frame after seeking $id backwards", (event) => {
    const actor = createActor(event.id);
    try {
      expect(actor.ready()).toBe(true);
      function capture() {
        const shot = actor.frame(event.milestones[2].timeMs / 1000, 0, 1);
        return [
          shot.eye.toArray(),
          ...actor.root.children.map((node) => [
            node.visible,
            node.position.toArray(),
            node.scale.toArray(),
            node instanceof Sprite ? node.material.opacity : null,
          ]),
        ];
      }
      const before = capture();
      for (let i = 0; i < event.views.length; i++) {
        const shot = actor.frame(event.endTimeMs / 1000, i, 1, Number(!!event.comparison));
        expect(shot.eye.length()).toBeGreaterThan(0);
      }
      expect(capture()).toEqual(before);
    } finally {
      actor.dispose();
    }
  });
  it.each(EVENT_REPLAYS)("frames $id from the same preset across aspect ratios", (event) => {
    const actor = createActor(event.id);
    try {
      const focus = new Vector3();
      for (const aspect of [9 / 16, 16 / 9]) {
        const camera = new PerspectiveCamera(65, aspect);
        const fit = eventCameraFit(camera);
        for (const view of event.views.keys()) {
          const shot = actor.frame(0, view, fit);
          const eye = shot.eye.clone();
          applyEventCamera(camera, shot, fit, focus);
          expect(shot.eye).toEqual(eye);
          expect(focus).toEqual(shot.target ?? new Vector3());
          expect(camera.position.distanceTo(focus)).toBeCloseTo(eye.distanceTo(focus) * fit);
          camera.updateMatrixWorld();
          const centre = focus.clone().project(camera);
          expect(Math.hypot(centre.x, centre.y)).toBeLessThan(1e-10);
        }
      }
    } finally {
      actor.dispose();
    }
  });
  it("holds the orbital frame and switches lensing without changing the clock", () => {
    const actor = createActor("tidal-encounter");
    try {
      const eye = actor.frame(0, 0, 1).eye;
      for (const variant of [0, 1, 2]) {
        const start = actor.frame(0, 0, 1, variant).ruler!.meter!;
        expect(start.fraction).toBeLessThanOrEqual(1);
        expect(start.fraction).toBeGreaterThan(start.marker!);
        actor.frame(23, 0, 1, variant);
        const scale = actor.lens!.mesh.scale.clone();
        for (const t of [23, 27, 30, 34, 37, 48, 70, 78, 105, 120]) {
          const shot = actor.frame(t, 0, 1, variant);
          expect(shot.eye).toEqual(eye);
          expect(shot.target?.length()).toBe(0);
          if (t <= 37) expect(actor.lens!.mesh.scale.x).toBeCloseTo(scale.x, 9);
        }
        actor.frame(30, 0, 1, variant);
        expect(actor.lens!.mesh.visible).toBe(false);
        actor.frame(30, 0, 1, variant, true);
        expect(actor.lens!.mesh.visible).toBe(true);
        actor.frame(30, 0, 1, variant, false);
        expect(actor.lens!.mesh.visible).toBe(false);
      }
    } finally {
      actor.dispose();
    }
  });
  it("keeps a selected physical ruler fixed across the full replay and between snapshots", () => {
    const actor = createActor("tidal-encounter");
    try {
      const camera = new PerspectiveCamera(65, 1.5);
      const fit = eventCameraFit(camera);
      for (const { view, label } of findEventReplay("tidal-encounter")!.setting!.scales!) {
        const shot = actor.frame(0, view, fit, 1);
        applyEventCamera(camera, shot, fit, new Vector3());
        const width = actor.ruler(camera, 720)!;
        expect(width.label).toBe(label);
        expect(width.pixels).toBeGreaterThan(50);
        expect(width.pixels).toBeLessThan(180);
        // The diameter of this model horizon is about 0.0395 AU.
        const horizon = actor.root.getObjectByName("Encounter horizon")!;
        const diameter = horizon.scale.x * 2;
        expect((diameter / shot.ruler!.worldLength) * parseFloat(label)).toBeCloseTo(0.0395, 4);
        const scale = actor.lens!.mesh.scale.x;
        for (const t of [30, 60, 78, 90, 120, 0]) {
          actor.frame(t, view, fit, 1);
          expect(actor.lens!.mesh.scale.x).toBeCloseTo(scale, 10);
          expect(actor.ruler(camera, 720)).toMatchObject({ label, pixels: width.pixels });
        }
      }
      for (const variant of [0, 1, 2]) {
        for (const t of [0, 20, 30, 39, 45, 54, 64, 68, 74, 77.99, 78, 78.01, 82, 120]) {
          const shot = actor.frame(t, 0, fit, variant);
          const lines = actor.root.children.filter((item) => item instanceof Line && item.visible);
          expect(lines.map((item) => item.name)).toEqual(["Stellar reference orbit"]);
          expect(shot.ruler?.readout).toContain(
            variant === 2 || t < 25 ? "Star distance" : "Half the gas",
          );
        }
      }
    } finally {
      actor.dispose();
    }
  });
  it("shows a continuous flyby and compares measured gas fractions on a common final frame", () => {
    const actor = createActor("tidal-encounter");
    try {
      const flyby = (t: number) => actor.frame(t, 0, 1, 2).ruler!;
      const pass = flyby(30);
      expect(pass.meter?.label).toBe("2.46 × tidal radius");
      expect(pass.meter!.fraction).toBeGreaterThan(pass.meter!.marker!);
      for (const t of [0, 12, 42, 50]) expect(flyby(t).label).toBe(pass.label);
      const horizon = actor.root.getObjectByName("Encounter horizon")!;
      const end = flyby(120);
      expect(end.label).toBe("70 AU");
      const size = horizon.scale.x;
      expect((2 * size * 70) / end.worldLength).toBeCloseTo(0.0395, 4);
      for (const [variant, inside] of [2561 / 24311, 292 / 23857].entries()) {
        const at = (t: number) => actor.frame(t, 0, 1, variant).ruler!;
        const last = at(120);
        expect(last.meter?.fraction).toBeCloseTo(inside, 4);
        for (const t of [72, 78, 94, 108, 120, 81]) {
          const ruler = at(t);
          expect(ruler.label).toBe(end.label);
          expect(horizon.scale.x).toBe(size);
        }
        expect(at(78).meter!.fraction).toBeGreaterThan(last.meter!.fraction);
        expect(at(120)).toEqual(last);
      }
    } finally {
      actor.dispose();
    }
  });
  it("keeps all three physical encounter views finite through the transition to snapshots", () => {
    const actor = createActor("tidal-encounter");
    try {
      for (const variant of [0, 1, 2]) {
        for (const t of [0, 15, 30, 44, 74, 76, 78, 94, 120, 31]) {
          const shot = actor.frame(t, 0, 1, variant);
          expect(shot.eye.distanceTo(shot.target!)).toBeCloseTo(7);
          expect(
            actor.root.children.every((node) => node.position.toArray().every(Number.isFinite)),
          ).toBe(true);
          if (t === 94)
            expect(actor.root.getObjectByName("Encounter star")?.visible).toBe(variant === 2);
        }
      }
    } finally {
      actor.dispose();
    }
  });
  it("keeps the lunar silhouette in front of the Sun at every supported camera fit", () => {
    const actor = createActor("eclipse-2024");
    try {
      const [, moon, sun] = actor.root.children.filter((node) => node instanceof Mesh);
      for (const fit of [0.8, 1, 2.4]) {
        const { eye } = actor.frame(14, 3, fit);
        const distance = eye.z * fit;
        expect(moon.position.z - moon.scale.x).toBeGreaterThan(sun.scale.x);
        expect((moon.scale.x * distance) / (distance - moon.position.z)).toBeCloseTo(1.0566);
      }
    } finally {
      actor.dispose();
    }
  });
});
