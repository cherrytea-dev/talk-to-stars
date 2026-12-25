import {
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Texture,
  type Object3D,
} from "three/webgpu";
import { remapStellarSurfaceLuminance } from "../stellar/stellarCatalog";
import { applySurfaceLighting } from "../../engine/rendering/surfaceLighting";

export const MEOWSA_SURFACE_URL = "/assets/solar-system-scope-sun-2k.jpg";

export function neutralizeMeowsaSurface(texture: Texture) {
  const image = texture.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const detail = remapStellarSurfaceLuminance(
      pixels.data[i] * 0.2126 + pixels.data[i + 1] * 0.7152 + pixels.data[i + 2] * 0.0722,
    );
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = detail;
  }
  context.putImageData(pixels, 0, 0);
  texture.image = canvas;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
}

const EAR_OUTER_COLOR = "#f39a55";
const EAR_INNER_COLOR = "#7d3042";

export function addCatEars(target: Object3D, kind: "star" | "planet") {
  const root = new Group();
  root.name = `cat-ears-${kind}`;
  const emissive = kind === "star";
  const outerColor = emissive ? "#ffc96f" : EAR_OUTER_COLOR;
  const outerMaterial = emissive
    ? new MeshBasicMaterial({ color: outerColor, toneMapped: false, side: DoubleSide })
    : new MeshStandardMaterial({ color: outerColor, roughness: 0.78, metalness: 0 });
  const innerMaterial = emissive
    ? new MeshBasicMaterial({ color: "#ff875c", toneMapped: false, side: DoubleSide })
    : new MeshStandardMaterial({ color: EAR_INNER_COLOR, roughness: 0.82, metalness: 0 });

  for (const side of [-1, 1] as const) {
    const ear = new Mesh(new ConeGeometry(0.34, 0.72, 3, 1, false), outerMaterial.clone());
    ear.position.set(side * 0.58, 0.92, 0);
    ear.rotation.z = side * -0.24;
    ear.rotation.y = side * 0.08;

    const inner = new Mesh(new ConeGeometry(0.19, 0.45, 3, 1, false), innerMaterial.clone());
    inner.position.set(0, 0.02, 0.235);
    inner.scale.set(0.86, 0.86, 0.34);
    ear.add(inner);
    root.add(ear);
  }

  target.add(root);
  outerMaterial.dispose();
  innerMaterial.dispose();
  return root;
}

/** Match the ears to the planet's directional or fully lit surface. */
export function setCatEarShadowsVisible(target: Object3D, visible: boolean) {
  const root = target.getObjectByName("cat-ears-planet");
  root?.traverse((object) => {
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
    const color = object.parent === root ? EAR_OUTER_COLOR : EAR_INNER_COLOR;
    applySurfaceLighting(object.material, { color, texture: null, shadowsVisible: visible });
  });
}

export function createKotikaSurfaceTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (!context) return texture;

  const ocean = context.createLinearGradient(0, 0, 0, canvas.height);
  ocean.addColorStop(0, "#f3a14f");
  ocean.addColorStop(0.5, "#dc6d31");
  ocean.addColorStop(1, "#a8442c");
  context.fillStyle = ocean;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const random = seededRandom("kotika-orange-earth");
  context.globalAlpha = 0.92;
  for (let continent = 0; continent < 19; continent += 1) {
    const centreX = random() * canvas.width;
    const centreY = canvas.height * (0.14 + random() * 0.72);
    const radiusX = 34 + random() * 105;
    const radiusY = 18 + random() * 58;
    context.fillStyle = continent % 3 === 0 ? "#ffc96b" : "#d78945";
    context.beginPath();
    for (let point = 0; point <= 22; point += 1) {
      const angle = (point / 22) * Math.PI * 2;
      const wobble = 0.62 + random() * 0.55;
      const x = centreX + Math.cos(angle) * radiusX * wobble;
      const y = centreY + Math.sin(angle) * radiusY * wobble;
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
  }

  context.globalAlpha = 0.36;
  context.strokeStyle = "#fff0cf";
  context.lineWidth = 7;
  for (let band = 0; band < 12; band += 1) {
    const y = random() * canvas.height;
    context.beginPath();
    context.moveTo(-40, y);
    for (let x = 0; x <= canvas.width + 80; x += 80) {
      context.lineTo(x, y + Math.sin(x * 0.018 + band) * (8 + random() * 9));
    }
    context.stroke();
  }

  context.globalAlpha = 0.7;
  context.fillStyle = "#ffe2b0";
  context.fillRect(0, 0, canvas.width, 22);
  context.fillRect(0, canvas.height - 22, canvas.width, 22);
  texture.needsUpdate = true;
  return texture;
}

export function getMeowsaStarColor() {
  return new Color("#ffc56e");
}

function seededRandom(seed: string) {
  let state = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    state ^= seed.charCodeAt(index);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
