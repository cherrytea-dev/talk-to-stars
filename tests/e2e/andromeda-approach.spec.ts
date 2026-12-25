import { expect, test } from "./fixtures/authorMode";
import type {
  Group,
  Quaternion,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  Vector3,
} from "three/webgpu";

interface AndromedaAudit {
  atlasLevel: string;
  hostChain: {
    galaxyId: string;
    stellarSystemId: string;
    stellarNeighbourhoodId: string;
    galaxyGroupId: string;
  };
  galacticLocalGroupTransition: { toWeight: number };
  galaxyRuntimes: Map<
    string,
    {
      position: Vector3;
      reconstructionOrientation: Quaternion;
      reconstruction: { root: Group; sampleCount: number } | null;
      reconstructionProfile: { diameterParsecs: number };
    }
  >;
  restoreSnapshot(snapshot: {
    position: number[];
    quaternion: number[];
    speed: number;
    selectedId: string;
    scaleMode: string;
    hostChain?: AndromedaAudit["hostChain"];
  }): void;
  setScaleMode(mode: "overview" | "physical"): void;
  setReconstructionVisible(visible: boolean): void;
}
type AuditWindow = Window & { __andromedaLab: AndromedaAudit };

for (const backend of ["webgl", "webgpu"] as const) {
  test(`resolves Andromeda through the disc on ${backend}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // A clean checkout omits the optional full Gaia pack. Only accept that
    // specific 404 when the real bundled manifest loads successfully.
    const optionalPack = "/catalog/gaia-dr3-pack/manifest.json";
    let missingPack = false;
    let bundledLoaded = false;
    page.on("response", (response) => {
      const path = new URL(response.url()).pathname;
      if (path === optionalPack && response.status() === 404) missingPack = true;
      if (path === "/catalog/gaia-dr3/manifest.json" && response.ok()) bundledLoaded = true;
    });
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      if (message.location().url.endsWith(optionalPack) && message.text().includes("404")) {
        missingPack = true;
        return;
      }
      errors.push(message.text());
    });
    // Other local tasks may edit watched modules during this camera audit.
    // Keep Vite HMR messages from reloading a partially completed approach.
    await page.routeWebSocket(/127\.0\.0\.1/, () => {});
    await page.addInitScript(() => {
      localStorage.setItem(
        "space-travel:panels",
        JSON.stringify({
          navigator: false,
          object: false,
          view: false,
          time: false,
          camera: false,
          guide: false,
          technical: true,
        }),
      );
    });
    await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          `
        const andromedaUpdate = FlightLab.prototype.updateGalaxyObjects;
        FlightLab.prototype.updateGalaxyObjects = function(...args) {
          window.__andromedaLab = this;
          return andromedaUpdate.apply(this, args);
        };
      `,
      });
    });
    await page.goto(
      `/lab/solar?target=andromeda-galaxy${backend === "webgl" ? "&forceWebgl=1" : ""}`,
    );
    await expect(page.getByTestId("lab-status")).toContainText("READY", { timeout: 30_000 });
    const move = async (
      offset: number[],
      tilt = 0,
      galaxyId = "andromeda-galaxy",
      selectedId = galaxyId,
    ) => {
      await page.evaluate(
        ({ offset, tilt, galaxyId, selectedId }) => {
          const lab = (window as AuditWindow).__andromedaLab;
          const runtime = lab.galaxyRuntimes.get(galaxyId)!;
          const diameter =
            (runtime.reconstructionProfile.diameterParsecs * (3.261563777 * 9460730472580.8)) / 1e6;
          const position = runtime.position
            .clone()
            .set(...(offset as [number, number, number]))
            .multiplyScalar(diameter)
            .applyQuaternion(runtime.reconstructionOrientation)
            .add(runtime.position);
          const orientation = runtime.reconstructionOrientation.clone();
          if (tilt)
            orientation.multiply(
              orientation.clone().setFromAxisAngle(runtime.position.clone().set(1, 0, 0), tilt),
            );
          lab.restoreSnapshot({
            position: position.toArray(),
            quaternion: orientation.toArray(),
            speed: 0,
            selectedId,
            scaleMode: "overview",
            hostChain: lab.hostChain,
          });
        },
        { offset, tilt, galaxyId, selectedId },
      );
    };
    const nearOpacity = () =>
      page.evaluate(() => {
        const runtime = (window as AuditWindow).__andromedaLab.galaxyRuntimes.get(
          "andromeda-galaxy",
        )!;
        const root = runtime.reconstruction?.root;
        const near = root?.getObjectByName("galaxy-near-stellar-light") as
          Mesh<PlaneGeometry, MeshBasicNodeMaterial> | undefined;
        return root?.visible && near?.visible ? near.material.opacity : 0;
      });
    await move([0, 0, 1.5]);
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (window as AuditWindow).__andromedaLab.galaxyRuntimes.get("andromeda-galaxy")!
                .reconstruction?.sampleCount,
          ),
        { timeout: 30_000 },
      )
      .toBe(131_072);
    await expect.poll(nearOpacity).toBe(0);
    await page.screenshot({ path: test.info().outputPath("andromeda-exterior.png") });
    // The previously skipped intermediate approach exposed the seven-spoke
    // ring artifact and premature screen-space grain reported by the user.
    await move([0, 0, 0.65]);
    await expect.poll(nearOpacity).toBe(0);
    await page.screenshot({ path: test.info().outputPath("andromeda-approach.png") });
    await move([0, -0.57, 0.31], Math.atan2(0.57, 0.31));
    await expect.poll(nearOpacity).toBe(0);
    await page.screenshot({ path: test.info().outputPath("andromeda-inclined-approach.png") });
    await move([0.15, 0, 0.12]);
    await expect.poll(nearOpacity).toBeGreaterThan(0.5);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const lab = (window as AuditWindow).__andromedaLab;
          return [lab.atlasLevel, lab.hostChain.galaxyId];
        }),
      )
      .toEqual(["galactic", "andromeda-galaxy"]);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as AuditWindow).__andromedaLab.galaxyRuntimes
              .get("andromeda-galaxy")!
              .reconstruction?.root.getObjectByName("galaxy-integrated-light")?.visible,
        ),
      )
      .toBe(false);
    await expect(page.getByTestId("gpu-status")).toHaveText("OK");
    await page.screenshot({ path: test.info().outputPath("andromeda-in-disc.png") });
    // Continue through the model rather than stopping on its front surface.
    await move([0.15, 0, -0.04]);
    await expect.poll(nearOpacity).toBeGreaterThan(0.5);
    await page.screenshot({ path: test.info().outputPath("andromeda-through-disc.png") });
    await move([0.18, -0.08, 0.006], Math.PI / 2);
    await expect.poll(nearOpacity).toBeGreaterThan(0.5);
    await page.screenshot({ path: test.info().outputPath("andromeda-along-disc.png") });
    await page.evaluate(() => (window as AuditWindow).__andromedaLab.setScaleMode("physical"));
    await expect.poll(nearOpacity).toBe(0);
    await page.evaluate(() => {
      const lab = (window as AuditWindow).__andromedaLab;
      lab.setScaleMode("overview");
      lab.setReconstructionVisible(false);
    });
    await expect.poll(nearOpacity).toBe(0);
    await page.evaluate(() =>
      (window as AuditWindow).__andromedaLab.setReconstructionVisible(true),
    );
    for (const galaxyId of ["triangulum-galaxy", "large-magellanic-cloud", "m81-pilot"]) {
      // A selected Solar target must not keep a physically enclosing galaxy at L5/L6.
      await move([0.16, 0, 0.008], 0, galaxyId, "sun");
      await expect
        .poll(() =>
          page.evaluate(() => {
            const lab = (window as AuditWindow).__andromedaLab;
            return [lab.atlasLevel, lab.hostChain.galaxyId];
          }),
        )
        .toEqual(["galactic", galaxyId]);
      await expect
        .poll(
          () =>
            page.evaluate((id) => {
              const lab = (window as AuditWindow).__andromedaLab;
              const root = lab.galaxyRuntimes.get(id)!.reconstruction?.root;
              return Boolean(
                root?.visible &&
                root.getObjectByName("galaxy-near-stellar-light")?.visible &&
                !root.getObjectByName("galaxy-integrated-light")?.visible,
              );
            }, galaxyId),
          { timeout: 15_000 },
        )
        .toBe(true);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as AuditWindow).__andromedaLab.galacticLocalGroupTransition.toWeight,
          ),
        )
        .toBeLessThan(0.005);
      await move([0, 0, 1.2], 0, galaxyId, "sun");
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const lab = (window as AuditWindow).__andromedaLab;
              return [lab.atlasLevel, lab.hostChain.galaxyId];
            }),
          { message: `leave ${galaxyId}'s L4 frame` },
        )
        .not.toEqual(["galactic", galaxyId]);
    }
    if (missingPack) expect(bundledLoaded).toBe(true);
    expect(errors).toEqual([]);
  });
}
