import { Color, MeshStandardNodeMaterial, type Texture } from "three/webgpu";
import { float, mix, normalView, smoothstep, texture, uniform, uv, vec2, vec3 } from "three/tsl";
import {
  brownDwarfDisplayHeat,
  BROWN_DWARF_SURFACE_SETTINGS,
  normalizeBrownDwarfSurfaceSettings,
  type BrownDwarfSurfaceKind,
  type BrownDwarfSurfaceSettings,
} from "../../features/stellar/brownDwarfVisualPolicy";

/** Shared atmospheric artwork and palette; the loader retains ownership of the source. */
export function createBrownDwarfSurfaceNodes(
  surface: Texture,
  sample: { temperatureKelvin: number; kind: BrownDwarfSurfaceKind },
) {
  const dark = uniform(new Color(BROWN_DWARF_SURFACE_SETTINGS.darkColor));
  const band = uniform(new Color(BROWN_DWARF_SURFACE_SETTINGS.bandColor));
  const wisp = uniform(new Color(BROWN_DWARF_SURFACE_SETTINGS.wispColor));
  const strength = uniform(BROWN_DWARF_SURFACE_SETTINGS.wispStrength);
  const emission = uniform(BROWN_DWARF_SURFACE_SETTINGS.emission);
  const drift = uniform(0);
  const heat = brownDwarfDisplayHeat(sample.temperatureKelvin);
  const coordinates = uv();
  // Differential motion by latitude, frozen with the Lab's Auto rotation control.
  const flowUv = vec2(
    coordinates.x.add(drift.mul(coordinates.y.mul(18).sin().mul(0.2).add(1))).fract(),
    coordinates.y,
  );
  const source = texture(surface, flowUv).rgb;
  const weights = vec3(0.2126, 0.7152, 0.0722);
  const luminance = source.dot(weights);
  const broad = texture(surface, flowUv.add(vec2(0, 0.006)))
    .rgb.dot(weights)
    .add(texture(surface, flowUv.sub(vec2(0, 0.006))).rgb.dot(weights))
    .mul(0.5);
  // Positive local detail isolates narrow bright cloud edges from broad bright belts.
  const ridges = smoothstep(0.004, 0.045, luminance.sub(broad));
  const palette = mix(dark, band, smoothstep(0.015, 0.5, luminance));
  const warm = sample.kind === "scarlet";
  const mask = warm ? ridges.mul(strength) : float(0);
  const coldPalette = mix(
    vec3(0.026, 0.022, 0.019),
    vec3(0.23, 0.19, 0.14),
    smoothstep(0.015, 0.5, luminance),
  );
  const colorNode =
    sample.kind === "source"
      ? source
      : sample.kind === "cold"
        ? coldPalette
        : mix(palette, wisp, mask.mul(0.7));
  const emissiveNode =
    sample.kind === "source" || sample.kind === "cold"
      ? vec3(0)
      : palette
          .mul(heat * 0.32)
          .add(wisp.mul(mask).mul(heat * 1.25))
          .mul(emission);
  const limb = normalView.z.clamp(0, 1).pow(0.4).mul(0.58).add(0.42);
  return {
    inspectionColor: colorNode.mul(limb).add(emissiveNode),
    colorNode,
    emissiveNode,
    setSettings(settings: Partial<BrownDwarfSurfaceSettings>) {
      const s = normalizeBrownDwarfSurfaceSettings(settings);
      dark.value.set(s.darkColor);
      band.value.set(s.bandColor);
      wisp.value.set(s.wispColor);
      strength.value = s.wispStrength;
      emission.value = s.emission;
    },
    setMotionTime(seconds: number) {
      drift.value = Number.isFinite(seconds) ? (Math.max(0, seconds) * 0.003) % 1 : 0;
    },
    advance(seconds: number) {
      if (sample.kind !== "source") drift.value = (drift.value + Math.max(0, seconds) * 0.003) % 1;
    },
  };
}

export function createBrownDwarfPreviewMaterial(
  surface: Texture,
  sample: { temperatureKelvin: number; kind: BrownDwarfSurfaceKind },
) {
  const nodes = createBrownDwarfSurfaceNodes(surface, sample);
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  material.colorNode = nodes.colorNode;
  material.emissiveNode = nodes.emissiveNode;
  return { ...nodes, material };
}
