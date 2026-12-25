import { Mesh, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EARTH, TOUR, type EventId } from "./events";
import { graphics } from "./eventGraphics";
import { scenes, type Frame } from "./eventScenes";

export function createEventRenderer(canvas: HTMLCanvasElement, id: EventId) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setClearColor(0x030711);
  const scene = new Scene(),
    camera = new PerspectiveCamera(43, 1, 0.008, 240);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 0.28;
  controls.maxDistance = 160;
  const g = graphics();
  scene.add(g.root);
  const animate = scenes[id](g);
  let previous = "",
    width = 0,
    height = 0,
    dirty = true;
  const invalidate = () => {
    dirty = true;
  };
  controls.addEventListener("change", invalidate);
  const observer = new ResizeObserver(invalidate);
  observer.observe(canvas);
  function draw(frame: Frame, force = false) {
    if (!dirty && !force) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const resize = w !== width || h !== height;
    if (resize) {
      width = w;
      height = h;
      renderer.setPixelRatio(Math.min(1.65, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    g.uniforms.t.value = frame.t;
    const { eye, look = [0, 0, 0], zoom = 1 } = animate(frame);
    const fixed =
      frame.view === TOUR || frame.view === EARTH || frame.view === "Follow planet" || id === "jet";
    controls.enabled = !fixed;
    if (fixed || previous !== frame.view || resize) {
      camera.position.set(...eye);
      camera.zoom = zoom * Math.min(1, camera.aspect / 1.53);
      camera.updateProjectionMatrix();
      controls.target.set(...look);
      controls.update();
      previous = frame.view;
    }
    g.sky.position.copy(camera.position);
    g.uniforms.aspectScale.value = (canvas.height * camera.projectionMatrix.elements[5]) / 2;
    renderer.render(scene, camera);
    dirty = false;
  }
  return {
    draw,
    reset() {
      previous = "";
      dirty = true;
    },
    dispose() {
      observer.disconnect();
      controls.dispose();
      g.root.traverse((node) => {
        const obj = node as Mesh;
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
