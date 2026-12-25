import { CanvasTexture, Sprite, SpriteMaterial } from "three/webgpu";

export function createAtlasLabelSprite(name: string, { depthTest = true } = {}) {
  const canvas = document.createElement("canvas");
  const text = name.toUpperCase();
  let context = canvas.getContext("2d");

  if (context) {
    context.font = "700 48px system-ui, sans-serif";
    canvas.width = Math.ceil(context.measureText(text).width + 32);
    canvas.height = 72;
    context = canvas.getContext("2d");
  }

  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "rgba(0, 3, 8, 0.92)";
    context.lineWidth = 8;
    context.lineJoin = "round";
    context.fillStyle = "#e9f8ff";
    context.font = "700 48px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.strokeText(text, canvas.width / 2, canvas.height / 2);
    context.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  const sprite = new Sprite(
    new SpriteMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      // Object names belong behind nearer physical surfaces. Screen guides can
      // opt out, but labels must never write rectangular patches into depth.
      depthTest,
      depthWrite: false,
    }),
  );
  sprite.userData.labelAspect = canvas.height / canvas.width;
  sprite.renderOrder = 8;
  return sprite;
}
