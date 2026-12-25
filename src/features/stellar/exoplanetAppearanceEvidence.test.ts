import { describe, expect, it } from "vitest";
import snapshot from "./data/exoplanetAppearanceEvidence.snapshot.json";
import pinned from "./data/nasaExoplanetCatalog.snapshot.json";
import {
  decodeAppearanceEvidence,
  type AppearanceEvidenceSnapshot,
} from "./exoplanetAppearanceEvidence";
import { resolveExoplanetAppearance } from "./exoplanetAppearancePolicy";
import { EXOPLANET_LAB_ASSETS } from "../solar/assetManifest";

const source = snapshot as AppearanceEvidenceSnapshot;
const evidence = decodeAppearanceEvidence(source);
describe("supplementary NASA appearance evidence", () => {
  it("only enriches pinned identities and records missing evidence explicitly", () => {
    const names = new Set(pinned.rows.map((row) => row[pinned.columns.indexOf("pl_name")]));
    expect(source.catalogueRevision).toBe(pinned.sourceRevision);
    expect(evidence.size).toBe(source.rows.length);
    expect(evidence.size + source.missingPlanetNames.length).toBe(names.size);
    for (const name of evidence.keys()) expect(names.has(name)).toBe(true);
  });
  it("preserves the calculated radius and minimum mass of GJ 887 b", () => {
    const entry = evidence.get("GJ 887 b")!;
    expect(entry.radius.origin).toBe("calculated");
    expect(entry.massProvenance).toBe("minimum-mass");
    expect(resolveExoplanetAppearance({ id: "gj-887-b" }, entry)).toMatchObject({
      family: "uncertain",
      density: null,
    });
  });
  it("preserves measured uncertainties and shared references for TRAPPIST-1 e", () => {
    const entry = evidence.get("TRAPPIST-1 e")!;
    expect(entry.radius.origin).toBe("published");
    expect(entry.radius.errorMinus).toBeLessThan(0);
    expect(entry.mass.referenceUrl).toBe(entry.radius.referenceUrl);
    expect(resolveExoplanetAppearance({ id: "trappist-1-e" }, entry).family).toBe("rocky-style");
  });
  it("uses only registered review assets and always suppresses them in Scientific", () => {
    const ids = new Set(EXOPLANET_LAB_ASSETS.map((asset) => asset.id));
    for (const [name, entry] of evidence) {
      const choice = resolveExoplanetAppearance({ id: name }, entry);
      expect(ids.has(choice.assetId!)).toBe(true);
      expect(resolveExoplanetAppearance({ id: name }, entry, "scientific").assetId).toBeNull();
      if (choice.density) expect(choice.density.lower).toBeLessThanOrEqual(choice.density.upper);
    }
  });
});
