/// <reference types="node" />

import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  DEEP_SPACE_BACKGROUND_ASSET_ID,
  DEEP_SPACE_BACKGROUND_CUBE_FACES,
  DEEP_SPACE_BACKGROUND_CUBE_URLS,
  L8_WORLD_SPHERE_ASSET_ID,
  L8_WORLD_SPHERE_CUBE_URLS,
  shouldUseL8WorldSphere,
} from "./deepSpaceBackground";

describe("deep-space background cube", () => {
  it("uses the model-completed 2MASS XSC sky", () => {
    expect(DEEP_SPACE_BACKGROUND_ASSET_ID).toBe("2mass-xsc-modelled");
    expect(DEEP_SPACE_BACKGROUND_CUBE_URLS).toEqual(
      DEEP_SPACE_BACKGROUND_CUBE_FACES.map(
        (face) => `/assets/cosmic-background-lab/2mass-xsc-modelled-cube-${face}.png`,
      ),
    );
  });

  it("keeps the neutral derived galaxy field through the L8-L9 overlap", () => {
    expect(L8_WORLD_SPHERE_ASSET_ID).toBe("derived-deep-galaxy");
    expect(L8_WORLD_SPHERE_CUBE_URLS).toEqual(
      DEEP_SPACE_BACKGROUND_CUBE_FACES.map(
        (face) => `/assets/cosmic-background-lab/derived-deep-galaxy-cube-${face}.png`,
      ),
    );
    expect(shouldUseL8WorldSphere("supercluster-basin")).toBe(true);
    expect(shouldUseL8WorldSphere("nearby-cosmic-web")).toBe(true);
    expect(shouldUseL8WorldSphere("galaxy-cluster")).toBe(false);
    expect(shouldUseL8WorldSphere("local-volume")).toBe(false);
  });

  it("ships one square PNG for every BoxGeometry face", async () => {
    expect(DEEP_SPACE_BACKGROUND_CUBE_FACES).toEqual(["px", "nx", "py", "ny", "pz", "nz"]);
    expect(DEEP_SPACE_BACKGROUND_CUBE_URLS).toHaveLength(6);

    for (const url of DEEP_SPACE_BACKGROUND_CUBE_URLS) {
      const image = await readFile(path.join(process.cwd(), "public", url));
      expect(image.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(image.readUInt32BE(16)).toBe(1_024);
      expect(image.readUInt32BE(20)).toBe(1_024);
    }
  });

  it("ships the six L8 cube faces", async () => {
    expect(L8_WORLD_SPHERE_CUBE_URLS).toHaveLength(6);

    for (const url of L8_WORLD_SPHERE_CUBE_URLS) {
      const image = await readFile(path.join(process.cwd(), "public", url));
      expect(image.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(image.readUInt32BE(16)).toBe(1_024);
      expect(image.readUInt32BE(20)).toBe(1_024);
    }
  });
});
