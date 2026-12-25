import {
  Color,
  Vector3,
  LoadingManager,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  WebGPURenderer,
} from "three/webgpu";
import { renderAtlasScene } from "../engine/rendering/atlasOverlayPass";
import {
  applyEventCamera,
  createEventReplayVisual,
  eventCameraFit,
} from "../engine/rendering/eventReplayVisual";
import { createStellarSpriteTexture } from "../engine/rendering/stellarSpriteTexture";
import { createScenarioPlayback, seekScenarioPlayback } from "../features/replay/scenarioPlayback";
import { compileMovie } from "./timeline";

type Frame = ReturnType<ReturnType<typeof compileMovie>["sample"]>;

function lettering(ctx: CanvasRenderingContext2D, frame: Frame) {
  ctx.save();
  ctx.scale(ctx.canvas.width / 1080, ctx.canvas.height / 1920);
  ctx.textAlign = "center";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 10;
  if (frame.credit) {
    const shade = ctx.createLinearGradient(0, 0, 0, 580);
    shade.addColorStop(0, "#010207");
    shade.addColorStop(0.57, "#010207b3");
    shade.addColorStop(1, "#01020700");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, 580);
    ctx.fillStyle = "#ffcc8f";
    ctx.font = "600 26px Arial";
    ctx.letterSpacing = "5px";
    ctx.fillText(frame.credit, 540, 190, 850);
  }
  if (frame.caption) {
    ctx.globalAlpha = frame.opacity;
    ctx.fillStyle = "#fff9ef";
    ctx.font = "bold 62px Arial";
    ctx.letterSpacing = "-1px";
    frame.caption.split("\n").forEach((line, i) => ctx.fillText(line, 540, 296 + 72 * i, 880));
  }
  ctx.restore();
}

// Offline sampling only. No UI, animation loop, wall-clock progression or adaptive resolution.
export async function prepare(movie: unknown, width: number, fps: number, clean: boolean) {
  const film = compileMovie(movie, fps);
  const height = (width * 16) / 9;
  const renderer = new WebGPURenderer({
    antialias: true,
    alpha: false,
    logarithmicDepthBuffer: true,
    forceWebGL: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(new Color("#010207"), 1);
  await renderer.init();
  const scene = new Scene();
  const camera = new PerspectiveCamera(65, width / height, 0.005, 500);
  const playback = createScenarioPlayback();
  const focus = new Vector3();
  const manager = new LoadingManager();
  const ready = new Promise<void>((resolve, reject) => {
    manager.onLoad = resolve;
    manager.onError = (url) => reject(new Error("Missing texture " + url));
  });
  const loader = new TextureLoader(manager);
  function load(url: string) {
    const map = loader.load(url);
    map.colorSpace = SRGBColorSpace;
    return map;
  }
  const actor = createEventReplayVisual(film.event.id, {
    core: createStellarSpriteTexture("core"),
    halo: createStellarSpriteTexture("halo"),
    sky: load("/assets/gaia-edr3-sky.png"),
    load,
  });
  scene.add(actor.root);
  await ready;
  if (!actor.ready()) throw new Error("Incomplete event assets");
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const ctx = output.getContext("2d", { alpha: false })!;
  function draw(index: number) {
    const frame = film.sample(index);
    const ms = seekScenarioPlayback(playback, frame.timeMs, 0, film.event.endTimeMs);
    camera.fov = frame.pose?.fov ?? 65;
    camera.setViewOffset(width, height, 0, -height * frame.offset, width, height);
    const fit = eventCameraFit(camera);
    const shot = actor.frame(ms / 1000, frame.view, fit, frame.alternate);
    if (frame.pose) {
      camera.position.fromArray(frame.pose.eye);
      camera.lookAt(...frame.pose.target);
      camera.rotateZ((frame.pose.roll * Math.PI) / 180);
    } else {
      applyEventCamera(camera, shot, fit, focus);
    }
    actor.updateLens(camera);
    renderAtlasScene(renderer, scene, camera, {
      labelsVisible: false,
      unlensedOverlays: Boolean(actor.lens),
    });
    ctx.drawImage(renderer.domElement, 0, 0);
    if (!clean) lettering(ctx, frame);
    return output.toDataURL("image/png").split(",")[1];
  }
  return { draw, frames: film.frames, source: film.event.sourceUrl, note: film.event.note };
}
