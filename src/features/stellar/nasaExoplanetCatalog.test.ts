import { describe, expect, it } from "vitest";

import { loadExoplanetCatalog, loadExoplanetRefresh } from "./exoplanetCatalogLoader";
import { EXOPLANET_HOST_CATALOG_SNAPSHOT } from "./exoplanetHostCatalog";
import {
  NASA_EXOPLANET_ADMISSION_REPORT,
  NASA_EXOPLANET_ADMISSION_SUMMARY,
  NASA_EXOPLANET_CATALOG_SNAPSHOT,
  NASA_EXOPLANET_SOURCE_SNAPSHOT,
} from "./nasaExoplanetCatalog";

describe("NASA exoplanet catalogue snapshot", () => {
  it("pins the audited 6,488-planet cohort without silently absorbing newer rows", () => {
    expect(NASA_EXOPLANET_SOURCE_SNAPSHOT.cohort).toMatchObject({
      pinnedPlanets: 6_488,
      sourcePlanets: 6_488,
    });
    expect(NASA_EXOPLANET_SOURCE_SNAPSHOT.cohort.deferredNewPlanets).toHaveLength(0);
    expect(NASA_EXOPLANET_CATALOG_SNAPSHOT.candidates).toHaveLength(6_488);
    expect(NASA_EXOPLANET_CATALOG_SNAPSHOT.sourceRevision).toMatch(/^sha256:/);
    expect(NASA_EXOPLANET_SOURCE_SNAPSHOT.hostSnapshotRevision).toBe(
      `sha256:${EXOPLANET_HOST_CATALOG_SNAPSHOT.sourceRevision.replace(/^sha256:/, "")}`,
    );
  });

  it("classifies every pinned planet as an addition or a reviewed rejection", () => {
    expect(
      NASA_EXOPLANET_ADMISSION_REPORT.additions.length +
        NASA_EXOPLANET_ADMISSION_REPORT.rejected.length,
    ).toBe(6_488);
    expect(NASA_EXOPLANET_ADMISSION_SUMMARY.additions).toBeGreaterThan(6_000);
    expect(NASA_EXOPLANET_ADMISSION_SUMMARY.rejected).toBeGreaterThan(0);
  });

  it("keeps geometry fallbacks explicit in the admitted visualization basis", () => {
    expect(NASA_EXOPLANET_ADMISSION_SUMMARY.visualizationBasis.real ?? 0).toBeGreaterThan(0);
    expect(NASA_EXOPLANET_ADMISSION_SUMMARY.visualizationBasis.modelled ?? 0).toBeGreaterThan(0);
    expect(NASA_EXOPLANET_ADMISSION_SUMMARY.visualizationBasis.illustrative ?? 0).toBeGreaterThan(
      0,
    );
  });

  it("keeps the optional catalogue behind the lazy feature boundary", async () => {
    const catalog = await loadExoplanetCatalog();
    expect(catalog.hosts.EXOPLANET_HOST_CATALOG_SUMMARY.hosts).toBe(4_877);
    expect(catalog.planets.NASA_EXOPLANET_ADMISSION_SUMMARY.pinnedPlanets).toBe(6_488);
    expect(catalog.admitted.ADMITTED_EXOPLANET_CATALOG_SUMMARY.planets).toBe(6_139);
  });

  it("keeps refresh transport behind a separate lazy boundary", async () => {
    const refresh = await loadExoplanetRefresh();
    expect(refresh.api.NASA_EXOPLANET_REFRESH_COLUMNS).toContain("pl_name");
    expect(refresh.policy.previewNasaExoplanetRefresh).toBeTypeOf("function");
  });
});
