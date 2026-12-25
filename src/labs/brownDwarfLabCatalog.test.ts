import { describe, expect, it } from "vitest";
import { Color, Texture } from "three/webgpu";
import {
  BROWN_DWARF_LAB_ASSET,
  BROWN_DWARF_LAB_SAMPLES,
  brownDwarfPreviewHeat,
  DEFAULT_BROWN_DWARF_LAB_SETTINGS,
  normalizeBrownDwarfLabSettings,
} from "./brownDwarfLabCatalog";
import { createBrownDwarfPreviewMaterial } from "../engine/rendering/brownDwarfSurface";

describe("brown dwarf atmosphere studies", () => {
  it("uses the reviewed banded artwork and keeps the comparison compact and labelled", () => {
    expect(BROWN_DWARF_LAB_ASSET.id).toBe("sbs-lab-gaseous-05");
    expect(BROWN_DWARF_LAB_ASSET.license.label).toBe("CC0 1.0 Universal");
    expect(BROWN_DWARF_LAB_SAMPLES.map((s) => s.kind)).toEqual([
      "source",
      "copper",
      "scarlet",
      "cold",
    ]);
    expect(BROWN_DWARF_LAB_SAMPLES[3].note).toContain("no emission");
  });
  it("never assigns visible self emission to the cold study and bounds the artistic heat grade", () => {
    expect(brownDwarfPreviewHeat(250)).toBe(0);
    expect(brownDwarfPreviewHeat(600)).toBe(0);
    expect(brownDwarfPreviewHeat(Number.NaN)).toBe(0);
    expect(brownDwarfPreviewHeat(1600)).toBeGreaterThan(brownDwarfPreviewHeat(900));
    expect(brownDwarfPreviewHeat(10000)).toBe(1);
    expect(
      normalizeBrownDwarfLabSettings({
        wispStrength: -1,
        emission: 5,
        darkColor: "invalid",
        bandColor: "#ab2304",
      }),
    ).toMatchObject({
      wispStrength: 0,
      emission: 1,
      darkColor: DEFAULT_BROWN_DWARF_LAB_SETTINGS.darkColor,
      bandColor: "#ab2304",
    });
  });
  it("changes preview uniforms without mutating shared artwork or allocating a corona", () => {
    const source = new Texture();
    source.offset.set(0.1, 0.2);
    const preview = createBrownDwarfPreviewMaterial(source, BROWN_DWARF_LAB_SAMPLES[2]);
    preview.setSettings({ bandColor: "#7f320a", wispColor: "#ed251c", emission: 0.5 });
    preview.advance(200);
    expect(source.offset.toArray()).toEqual([0.1, 0.2]);
    expect(preview.material.colorNode).toBeTruthy();
    expect(preview.material.emissiveNode).toBeTruthy();
    expect(preview.material.color).toEqual(new Color("#ffffff"));
    preview.material.dispose();
    source.dispose();
  });
});
