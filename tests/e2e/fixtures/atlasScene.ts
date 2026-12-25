import type { Page } from "@playwright/test";
import type { FlightSnapshot } from "../../../src/engine/state/urlState";

interface AtlasScene {
  state(): FlightSnapshot & {
    level: string;
    mode: string;
    drawCalls: number;
    gaiaRecords: number;
    rendererBytes: number;
  };
  detailPoint(): { id: string; x: number; y: number } | null;
  drawCalls(): number;
  telemetry(): { catalogRecords: number; aggregateLayers: number; modelSamples: number } | null;
  hasResidentSource(id: string): boolean;
  illustratedPlanets(): { id: string; asset: string }[];
  constellation(): { id: string | null; labels: number; segments: number };
}

declare global {
  interface Window {
    atlasScene: AtlasScene;
  }
}

/** Inspect the same scene the browser renders, without adding production diagnostics. */
export async function inspectAtlasScene(page: Page) {
  await page.route("**/src/engine/rendering/FlightLab.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
        const updateLevelForTest = FlightLab.prototype.updateAtlasLevel;
        FlightLab.prototype.updateAtlasLevel = function () {
          if (!window.atlasScene) {
            let telemetry = null;
            const publish = this.options.onStateChange;
            this.options.onStateChange = (state) => {
              const { catalogRecords, aggregateLayers, modelSamples } = state;
              telemetry = { catalogRecords, aggregateLayers, modelSamples };
              publish?.(state);
            };
            window.atlasScene = {
              state: () => ({
                ...this.getSnapshot(),
                level: this.atlasLevel,
                mode: this.controller.mode,
                drawCalls: this.renderer.info.render.drawCalls,
                gaiaRecords: this.residentGaiaRecords.length,
                rendererBytes: this.renderer.info.memory.total,
              }),
              drawCalls: () => this.renderer.info.render.drawCalls,
              telemetry: () => telemetry,
              detailPoint: () => {
                const rect = this.renderer.domElement.getBoundingClientRect();
                const overview = new Set(this.gaiaTileStream.getOverviewRecords().map(row => row[0]));
                this.camera.updateMatrixWorld();
                const projected = new Vector3();
                for (const [id, x, y, z] of this.streamedGaiaRecords) {
                  if (overview.has(id)) continue;
                  projected.set(x, y, z).sub(this.originOffset).project(this.camera);
                  if (projected.z < -1 || projected.z > 1 ||
                      Math.abs(projected.x) > 0.39 || Math.abs(projected.y) > 0.68) continue;
                  const px = rect.left + (projected.x + 1) * rect.width / 2;
                  const py = rect.top + (1 - projected.y) * rect.height / 2;
                  if (document.elementFromPoint(px, py) !== this.renderer.domElement) continue;
                  if (this.getObjectAt(px, py, "hover")?.id === "gaia-catalog-" + id)
                    return { id, x: px, y: py };
                }
                return null;
              },
              hasResidentSource: (id) => this.residentGaiaRecords.some(row => row[0] === id),
              illustratedPlanets: () => Array.from(this.exoplanetRuntimes.values())
                .filter(p => p.illustrativeSurface && p.mesh.material.map === p.illustrativeSurface)
                .map(p => ({ id: p.definition.id, asset: p.appearanceChoice.assetId })),
              constellation: () => {
                const highlight = this.constellationHighlight;
                return {
                  id: highlight?.activeId ?? null,
                  labels: highlight?.stars.filter(({ label }) => label.visible).length ?? 0,
                  segments: (highlight?.lines.geometry.getAttribute("position")?.count ?? 0) / 2,
                };
              },
            };
          }
          return updateLevelForTest.call(this);
        };
      `,
    });
  });
}
