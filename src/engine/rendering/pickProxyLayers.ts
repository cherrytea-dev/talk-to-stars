import type { Object3D, Raycaster } from "three/webgpu";

export const PICK_PROXY_LAYER = 1;

export function excludePickProxyFromColorPass(proxy: Object3D) {
  proxy.layers.set(PICK_PROXY_LAYER);
}

export function enablePickProxyRaycasting(raycaster: Raycaster) {
  raycaster.layers.enable(PICK_PROXY_LAYER);
}
