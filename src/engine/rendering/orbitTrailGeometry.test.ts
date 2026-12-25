import { BufferAttribute, Color, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";

import { DEFAULT_ATLAS_VISUAL_SETTINGS } from "../../features/atlas/atlasVisualPreferences";
import { createOrbitTrailGeometry, updateOrbitTrailGeometry } from "./orbitTrailGeometry";

describe("orbit trail geometry", () => {
  const path = Array.from({ length: 33 }, (_, index) => {
    const angle = (index / 32) * Math.PI * 2;
    return new Vector3(Math.cos(angle) * 4, Math.sin(angle) * 2, 0);
  });

  it("builds only the configured trailing fraction", () => {
    const geometry = createOrbitTrailGeometry(path, path[8], new Color("#ffffff"), {
      ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
      trailEnabled: true,
      trailLengthPercent: 25,
    });

    expect(geometry.getAttribute("position").count).toBe(8 * 6);
    expect(geometry.getAttribute("color").count).toBe(8 * 6);
  });

  it("returns empty geometry when trails are disabled", () => {
    const geometry = createOrbitTrailGeometry(
      path,
      path[8],
      new Color("#ffffff"),
      { ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit, trailEnabled: false },
    );
    expect(geometry.getAttribute("position")).toBeUndefined();
  });

  it("keeps the trail widest at the body and tapers toward its past position", () => {
    const geometry = createOrbitTrailGeometry(
      path,
      path[8],
      new Color("#ffffff"),
      {
        ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
        trailEnabled: true,
        trailTaper: 1,
      },
      0.4,
    );
    const positions = geometry.getAttribute("position");
    const tailWidth = new Vector3()
      .fromBufferAttribute(positions, 0)
      .distanceTo(new Vector3().fromBufferAttribute(positions, 1));
    const headWidth = new Vector3()
      .fromBufferAttribute(positions, positions.count - 1)
      .distanceTo(new Vector3().fromBufferAttribute(positions, positions.count - 2));

    expect(headWidth).toBeCloseTo(0.8, 4);
    expect(headWidth).toBeGreaterThan(tailWidth * 8);
  });

  it("interpolates the trail head between orbit samples", () => {
    const currentOffset = path[8].clone().lerp(path[9], 0.37);
    const geometry = createOrbitTrailGeometry(
      path,
      currentOffset,
      new Color("#ffffff"),
      {
        ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
        trailEnabled: true,
      },
      0.4,
    );
    const positions = geometry.getAttribute("position");
    const headCentre = new Vector3()
      .fromBufferAttribute(positions, positions.count - 1)
      .add(new Vector3().fromBufferAttribute(positions, positions.count - 2))
      .multiplyScalar(0.5);

    expect(headCentre.distanceTo(currentOffset)).toBeLessThan(1e-5);
  });

  it("attaches the trail head to a body between curved guide segments", () => {
    const currentOffset = path[8]
      .clone()
      .lerp(path[9], 0.37)
      .add(new Vector3(0.08, 0.12, 0));
    const geometry = createOrbitTrailGeometry(
      path,
      currentOffset,
      new Color("#ffffff"),
      {
        ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
        trailEnabled: true,
      },
      0.4,
    );
    const positions = geometry.getAttribute("position");
    const headCentre = new Vector3()
      .fromBufferAttribute(positions, positions.count - 1)
      .add(new Vector3().fromBufferAttribute(positions, positions.count - 2))
      .multiplyScalar(0.5);

    expect(headCentre.distanceTo(currentOffset)).toBeLessThan(1e-5);
  });

  it("turns the ribbon width toward the camera", () => {
    const geometry = createOrbitTrailGeometry(
      path,
      path[8],
      new Color("#ffffff"),
      {
        ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
        trailEnabled: true,
      },
      0.4,
      new Vector3(10, 0, 0),
    );
    const positions = geometry.getAttribute("position");
    const headWidth = new Vector3()
      .fromBufferAttribute(positions, positions.count - 1)
      .sub(new Vector3().fromBufferAttribute(positions, positions.count - 2));

    expect(Math.abs(headWidth.z)).toBeGreaterThan(0.7);
  });

  it("provides the actual tapered half-width for the per-fragment camera clearance", () => {
    const geometry = createOrbitTrailGeometry(
      path,
      path[8],
      new Color("white"),
      {
        ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
        trailEnabled: true,
        trailTaper: 1,
      },
      0.4,
    );
    const positions = geometry.getAttribute("position");
    const widths = geometry.getAttribute("trailHalfWidth");
    for (let index = 0; index < positions.count; index += 6) {
      const left = new Vector3().fromBufferAttribute(positions, index);
      const right = new Vector3().fromBufferAttribute(positions, index + 1);
      expect(widths.getX(index)).toBeCloseTo(left.distanceTo(right) * 0.5, 6);
      expect(widths.getX(index + 1)).toBe(widths.getX(index));
    }
    expect(widths.getX(widths.count - 1)).toBeCloseTo(0.4);
    expect(widths.getX(0)).toBeLessThan(widths.getX(widths.count - 1));
    if (!(widths instanceof BufferAttribute))
      throw new Error("Expected a contiguous trail width attribute.");
    expect(widths.updateRanges).toEqual([{ start: 0, count: widths.count }]);
  });

  it("updates persistent attributes without reallocating GPU-facing buffers", () => {
    const settings = {
      ...DEFAULT_ATLAS_VISUAL_SETTINGS.orbit,
      trailEnabled: true,
    };
    const geometry = createOrbitTrailGeometry(path, path[8], new Color("#ffffff"), settings, 0.4);
    const position = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");
    const width = geometry.getAttribute("trailHalfWidth");

    const update = updateOrbitTrailGeometry(
      geometry,
      path,
      path[9],
      new Color("#88ccff"),
      settings,
      0.4,
      new Vector3(10, 2, 0),
    );

    expect(update.reallocated).toBe(false);
    expect(geometry.getAttribute("position")).toBe(position);
    expect(geometry.getAttribute("color")).toBe(color);
    expect(geometry.getAttribute("trailHalfWidth")).toBe(width);
    expect(geometry.drawRange.count).toBe(update.vertexCount);
  });
});
