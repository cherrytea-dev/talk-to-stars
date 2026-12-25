import { Object3D, PerspectiveCamera, Raycaster } from "three/webgpu";
import { describe, expect, it } from "vitest";

import { enablePickProxyRaycasting, excludePickProxyFromColorPass } from "./pickProxyLayers";

describe("pick proxy layers", () => {
  it("keeps pick geometry out of the camera color pass but available to raycasting", () => {
    const proxy = new Object3D();
    const camera = new PerspectiveCamera();
    const raycaster = new Raycaster();

    excludePickProxyFromColorPass(proxy);
    enablePickProxyRaycasting(raycaster);

    expect(camera.layers.test(proxy.layers)).toBe(false);
    expect(raycaster.layers.test(proxy.layers)).toBe(true);
  });
});
