import { loadEventFiles } from "../engine/rendering/eventReplayVisual";
import { plotTransit } from "./transit";
import { prepareAtlasScene } from "./atlasScenes";
import { findEventReplay } from "../features/replay/eventReplay";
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
  const resources = {
    core: createStellarSpriteTexture("core"),
    halo: createStellarSpriteTexture("halo"),
    sky: load("/assets/gaia-edr3-sky.png"),
    load,
  };
  const local = findEventReplay(film.event.id);
  const actor =
    local &&
    createEventReplayVisual(local.id, { ...resources, files: await loadEventFiles(local.id) });
  if (actor) scene.add(actor.root);
  const atlas = actor
    ? undefined
    : await prepareAtlasScene(film.event.id, scene, camera, resources, loader, renderer, ready);

  await ready;
  if (actor && !actor.ready()) throw new Error("Incomplete event assets");
  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const ctx = output.getContext("2d", { alpha: false })!;
  const glow = document.createElement("canvas");
  glow.width = width / 4;
  glow.height = height / 4;
  const light = glow.getContext("2d")!;
  function draw(index: number) {
    const frame = film.sample(index);
    const ms = seekScenarioPlayback(
      playback,
      frame.timeMs,
      "startTimeMs" in film.event ? film.event.startTimeMs : 0,
      film.event.endTimeMs,
    );
    camera.fov = frame.pose?.fov ?? 65;
    camera.setViewOffset(width, height, 0, -height * frame.offset, width, height);
    const fit = eventCameraFit(camera);
    const shot = actor?.frame(ms / 1000, frame.view, fit, Number(frame.alternate));
    if (frame.pose) {
      camera.position.fromArray(frame.pose.eye);
      camera.lookAt(...frame.pose.target);
      camera.rotateZ((frame.pose.roll * Math.PI) / 180);
    } else {
      applyEventCamera(camera, shot!, fit, focus);
    }
    actor?.updateLens(camera);
    const state = atlas?.(ms, frame.view, frame.seconds);
    renderAtlasScene(renderer, scene, camera, {
      labelsVisible: false,
      unlensedOverlays: Boolean(actor?.lens || state?.lens),
    });
    ctx.drawImage(renderer.domElement, 0, 0);
    if (atlas) {
      // Photographic light scatter in the output only, after the physical colour pass.
      light.drawImage(output, 0, 0, glow.width, glow.height);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.filter = "blur(" + width * 0.035 + "px) brightness(145%)";
      ctx.globalAlpha = 0.19;
      ctx.drawImage(glow, 0, 0, width, height);
      ctx.restore();
    }
    if (state?.glare) {
      ctx.fillStyle = "rgba(235,244,255," + state.glare + ")";
      ctx.fillRect(0, 0, width, height);
    }
    if (!clean) {
      lettering(ctx, frame);
      if (frame.moon) plotTransit(ctx, frame.moon, ms, frame.times);
    }
    return output.toDataURL("image/png").split(",")[1];
  }
  return { draw, frames: film.frames, source: film.event.sourceUrl, note: film.event.note };
}
