import { writeFile } from "node:fs/promises";
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector2,
} from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// GLTFExporter uses FileReader to assemble the final GLB Blob.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const material = (name, color, metalness, roughness) =>
  new MeshStandardMaterial({
    name,
    color,
    metalness,
    roughness,
    emissive: color,
    emissiveIntensity: 0.18,
  });
const insulation = material("Silver thermal blankets", "#b5b9bd", 0.42, 0.58);
const ceramic = material("White ceramic insulation", "#e4e6df", 0.12, 0.69);
const frame = material("Anodized supports", "#343c47", 0.45, 0.48);
const foil = material("Gold thermal foil", "#bd8130", 0.43, 0.53);
const nozzle = material("Thruster interiors", "#232021", 0.18, 0.83);
const cells = material("Blue photovoltaic cells", "#223e68", 0.29, 0.39);
const busbars = material("Photovoltaic busbars", "#7790a3", 0.32, 0.57);

function group(parent, name, x = 0, y = 0, z = 0) {
  const part = new Group();
  part.name = name;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function mesh(parent, geometry, surface, x, y, z) {
  const part = new Mesh(geometry, surface);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function box(parent, width, height, depth, surface, x, y, z) {
  return mesh(parent, new BoxGeometry(width, height, depth), surface, x, y, z);
}

function cylinder(parent, top, bottom, height, sides, surface, x, y, z) {
  return mesh(parent, new CylinderGeometry(top, bottom, height, sides), surface, x, y, z);
}

function solarWing(parent, name, root, span, depth, panels, direction) {
  const wing = group(parent, name, ...root);
  box(wing, 0.58, 0.11, 0.13, frame, direction * 0.29, 0, 0);
  const panelWidth = (span - 0.58) / panels;
  const cellGeometries = [];
  const busbarGeometries = [];
  for (let panel = 0; panel < panels; panel++) {
    const x = direction * (0.58 + (panel + 0.5) * panelWidth);
    const width = panelWidth - 0.045;
    box(wing, width, 0.062, depth, frame, x, 0, 0);
    for (let column = 0; column < 10; column++) {
      const px = x + ((column + 0.5) / 10 - 0.5) * width;
      for (let row = 0; row < 6; row++) {
        const pz = ((row + 0.5) / 6 - 0.5) * depth;
        cellGeometries.push(
          new PlaneGeometry(width / 10 - 0.01, depth / 6 - 0.014)
            .rotateX(-Math.PI / 2)
            .translate(px, 0.034, pz),
        );
      }
    }
    for (const z of [-depth / 2 + 0.04, depth / 2 - 0.04]) {
      busbarGeometries.push(new BoxGeometry(width, 0.012, 0.018).translate(x, 0.04, z));
    }
  }
  mesh(wing, mergeGeometries(cellGeometries), cells, 0, 0, 0);
  mesh(wing, mergeGeometries(busbarGeometries), busbars, 0, 0, 0);
  return wing;
}

// Metres. The stack axis is +Y and the representative high-gain dish opens along +Z.
// Primary proportions follow the ESA factsheet and the exploded spacecraft view.
const spacecraft = new Group();
spacecraft.name = "BepiColombo";
const mtm = group(spacecraft, "MercuryTransferModule", 0, -2.05, 0);
box(mtm, 3.9, 1.94, 3.6, insulation, 0, 0, 0);
box(mtm, 3.74, 0.08, 3.45, foil, 0, -0.98, 0);
box(mtm, 3.46, 0.11, 3.22, ceramic, 0, 0.99, 0);
for (const x of [-1.17, 1.17]) {
  for (const z of [-0.98, 0.98]) {
    cylinder(mtm, 0.26, 0.32, 0.18, 24, frame, x, -1.05, z);
    cylinder(mtm, 0.25, 0.25, 0.025, 24, nozzle, x, -1.15, z);
  }
  box(mtm, 0.3, 0.2, 0.22, frame, x, 0.74, 1.85);
}
solarWing(mtm, "Port transfer solar wing", [-1.95, 0.08, 0], 13.05, 2.05, 5, -1);
solarWing(mtm, "Starboard transfer solar wing", [1.95, 0.08, 0], 13.05, 2.05, 5, 1);

const mpo = group(spacecraft, "MercuryPlanetaryOrbiter");
box(mpo, 2.4, 1.7, 2.2, insulation, 0, 0, 0);
box(mpo, 2.34, 1.57, 0.039, ceramic, 0, 0, 1.114);
box(mpo, 2.2, 0.05, 2.13, foil, 0, -0.85, 0);
box(mpo, 3.7, 1.26, 0.13, ceramic, 0, 0.02, -1.15);
for (let index = 0; index < 17; index++) {
  box(mpo, 0.025, 1.22, 0.055, insulation, (index - 8) * 0.2, 0.02, -1.22);
}
for (const x of [-0.87, 0.85]) {
  box(mpo, 0.27, 0.23, 0.09, frame, x, 0.37, 1.16);
  cylinder(mpo, 0.09, 0.14, 0.12, 16, frame, x, -0.91, 0.76);
}
const mpoWing = solarWing(mpo, "MpoSolarWing", [1.2, 0.23, 0.05], 7.5, 1.18, 3, 1);
mpoWing.rotation.x = Math.PI / 3;

const antenna = group(mpo, "High gain antenna", -1.07, 0.48, 1.65);
box(mpo, 0.09, 0.11, 0.67, frame, -1.07, 0.48, 1.4);
const dishProfile = Array.from({ length: 10 }, (_, index) => {
  const fraction = index / 9;
  return new Vector2(0.52 * fraction, 0.16 * fraction ** 2);
});
const dishMaterial = ceramic.clone();
dishMaterial.side = DoubleSide;
const dish = new LatheGeometry(dishProfile, 32);
dish.normalizeNormals();
mesh(antenna, dish, dishMaterial, 0, 0, 0).rotation.x = Math.PI / 2;
cylinder(antenna, 0.035, 0.05, 0.29, 12, frame, 0, 0, 0.13).rotation.x = Math.PI / 2;
cylinder(antenna, 0.07, 0.07, 0.055, 16, foil, 0, 0, 0.28).rotation.x = Math.PI / 2;

const sunshield = group(spacecraft, "MioSunshieldAndInterface");
cylinder(sunshield, 1.26, 1.31, 0.77, 8, insulation, 0, 1.235, 0);
cylinder(sunshield, 1.33, 1.33, 0.115, 8, ceramic, 0, 1.04, 0);
cylinder(sunshield, 1.11, 1.28, 0.55, 8, ceramic, 0, 1.88, 0);
const mio = group(spacecraft, "Mio", 0, 2.7, 0);
cylinder(mio, 0.9, 0.9, 1.1, 8, foil, 0, 0, 0);
cylinder(mio, 0.88, 0.88, 0.4, 8, cells, 0, 0.36, 0);
cylinder(mio, 0.93, 0.93, 0.055, 8, frame, 0, 0.55, 0);
cylinder(mio, 0.06, 0.06, 0.16, 12, insulation, 0, 0.64, 0);

const binary = await new GLTFExporter().parseAsync(spacecraft, { binary: true });
await writeFile(
  new URL("../public/assets/spacecraft/bepicolombo.glb", import.meta.url),
  new Uint8Array(binary),
);
