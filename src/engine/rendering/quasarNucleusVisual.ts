import { QUASAR_JET_DIRECTION } from "../../features/extragalactic/quasarAtlasView";
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  MathUtils,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from "three/webgpu";
import { QUASAR_HOST, QUASAR_JET } from "../../features/extragalactic/quasarHost";
import {
  icrsDistanceToDisplayPosition,
} from "../../features/stellar/coordinates";

function glowTexture(core: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (core) {
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.085, "#fffaf1");
    light.addColorStop(0.16, "rgba(234,239,255,.88)");
    light.addColorStop(0.3, "rgba(205,218,250,.29)");
    light.addColorStop(0.54, "rgba(173,193,240,.055)");
  } else {
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.3, "rgba(238,245,255,.72)");
    light.addColorStop(0.7, "rgba(177,211,255,.13)");
  }
  light.addColorStop(1, "rgba(103,151,235,0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** All offsets are local to the nucleus, in units of the host's 30″ optical diameter. */
export function createQuasarNucleusVisual() {
  const root = new Group();
  root.name = "3C 273 optical nucleus and outer jet";
  root.visible = false;
  const core = new Sprite(
    new SpriteMaterial({
      map: glowTexture(true),
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  core.renderOrder = 6;
  const jet = new Group();
  const jetMaterial = new SpriteMaterial({
    map: glowTexture(false),
    color: "#badcff",
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const direction = QUASAR_JET_DIRECTION;
  // Overlapping soft parcels represent the observed outer emission envelope.
  // Their individual shapes and emissivities are illustrative.
  for (let i = 0; i < 52; i++) {
    const t = (i + 0.5) / 52;
    const offset = MathUtils.lerp(QUASAR_JET.innerArcseconds, QUASAR_JET.outerArcseconds, t);
    const knot = new Sprite(jetMaterial);
    knot.position.copy(direction).multiplyScalar(offset / 30);
    const envelope = Math.sin(t * Math.PI) ** 0.4;
    const ridge = 0.5 + 0.5 * Math.cos(29 * t + 1.8 * Math.sin(9 * t) + 0.5 * Math.cos(16 * t));
    knot.scale.setScalar((0.010 + 0.018 * ridge) * envelope);
    knot.renderOrder = 5;
    jet.add(knot);
  }
  const observer = icrsDistanceToDisplayPosition(QUASAR_HOST.raDegrees, QUASAR_HOST.decDegrees, 1)
    .normalize()
    .negate();
  root.add(core, jet);
  return {
    root,
    setTilt(degrees: number) {
      const slope = Math.tan(MathUtils.degToRad(MathUtils.clamp(degrees, 0, 45)));
      for (const knot of jet.children) {
        const projectedLength = knot.position.dot(direction);
        knot.position
          .copy(direction)
          .multiplyScalar(projectedLength)
          .addScaledVector(observer, projectedLength * slope);
      }
    },
    dispose() {
      core.material.map?.dispose();
      core.material.dispose();
      jetMaterial.map?.dispose();
      jetMaterial.dispose();
    },
    update(centre: Vector3, diameter: number, diameterPixels: number, opacity = 1) {
      root.position.copy(centre);
      root.scale.setScalar(diameter);
      // Screen-space glare of an unresolved optical source, independent of body size.
      const glarePixels = (15 + 42 * MathUtils.smoothstep(diameterPixels, 2, 280)) * (0.4 + 0.6 * opacity);
      core.scale.setScalar(glarePixels / Math.max(0.001, diameterPixels));
      core.material.opacity = opacity;
      jetMaterial.opacity = opacity * 0.22 * MathUtils.smoothstep(diameterPixels, 10, 85);
      jet.visible = jetMaterial.opacity > 0.001;
    },
  };
}
