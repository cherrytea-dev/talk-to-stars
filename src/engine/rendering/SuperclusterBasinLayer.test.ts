import { afterEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { SuperclusterBasinLayer } from "./SuperclusterBasinLayer";

afterEach(() => vi.unstubAllGlobals());

describe("distant basin lifecycle", () => {
  it("does not fetch hidden L8 assets at startup and starts one load on demand", () => {
    vi.stubGlobal("document", {
      createElement: () => ({ width: 64, height: 64, getContext: () => null }),
    });
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetch);
    const layer = new SuperclusterBasinLayer();
    const input = {
      weight: 0,
      boundaryVisible: true,
      velocityVisible: false,
      originOffset: new Vector3(),
      camera: new PerspectiveCamera(),
      viewportHeight: 900,
      provenanceMode: false,
    };
    layer.update(input);
    expect(fetch).not.toHaveBeenCalled();
    expect(layer.root.visible).toBe(false);
    layer.update({ ...input, weight: 0.5 });
    expect(fetch).toHaveBeenCalledTimes(3);
    layer.preload();
    layer.update({ ...input, weight: 1 });
    expect(fetch).toHaveBeenCalledTimes(3);
    layer.dispose();
  });
});
