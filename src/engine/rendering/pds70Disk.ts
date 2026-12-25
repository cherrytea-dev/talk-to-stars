import {
  AdditiveBlending,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three/webgpu";
import { applyLocalObjectPrecision } from "./localObjectPrecision";
import { AU_DISPLAY_UNITS } from "../../features/solar/solarUnits";

export const PDS70_ID = "nea:system:pds 70";
export const PDS70_RADIUS_AU = 101;
const tau = Math.PI * 2;
const bell = (x: number, width: number) => Math.exp(-0.5 * (x / width) ** 2);

// Keppler et al. (2019), ALMA continuum peak near 74 au, possible
// shoulder at 60 au. The fine structure and scattering palette are artistic.
export function dustProfile(r: number) {
  return (
    0.94 * bell(r - 74, 6) +
    0.29 * bell(r - 60, 3.8) +
    0.17 * bell(r - 79, 13) +
    0.42 * bell(r - 5, 2.4)
  );
}
function scatteringMap() {
  const w = 1024,
    h = 256,
    data = new Uint8Array(w * h * 4);
  let seed = 70;
  const lattice = Float32Array.from(
    { length: 65536 },
    () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const sample = (x: number, y: number) => lattice[((y & 255) << 8) + (x & 255)];
  const smooth = (x: number) => x * x * (3 - 2 * x);
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    return (
      (sample(i, j) * (1 - u) + sample(i + 1, j) * u) * (1 - v) +
      (sample(i, j + 1) * (1 - u) + sample(i + 1, j + 1) * u) * v
    );
  }
  for (let x = 0; x < w; x++) {
    const angle = (tau * x) / w;
    for (let y = 0; y < h; y++) {
      const r = (PDS70_RADIUS_AU * (y + 0.5)) / h;
      const a = angle + r * 0.047;
      const u = Math.cos(a),
        v = Math.sin(a);
      let cloud = 0;
      for (let k = 1; k <= 32; k *= 2) {
        cloud += (noise(u * 2.7 * k, (v * 2.7 + r * 0.32) * k) - 0.5) / Math.pow(k, 0.65);
      }
      const edge = r + 1.3 * Math.sin(angle * 2 + 0.7) + 0.8 * cloud;
      const strands = 0.5 + 0.5 * Math.cos(edge * 1.35 + cloud * 3 + Math.sin(a * 5));
      const highlight = bell(edge - 70, 4);
      const density =
        dustProfile(edge) *
        (0.82 + 0.25 * Math.cos(angle - 0.8)) *
        (0.8 + 0.32 * strands + 0.56 * cloud);
      const warm = bell(edge - 68, 13) + bell(edge - 4, 9);
      const i = 4 * (y * w + x);
      data[i] = Math.min(255, 131 + 140 * warm);
      data[i + 1] = Math.min(255, 163 + 42 * highlight + cloud * 36);
      data[i + 2] = Math.min(255, 230 - 91 * warm + highlight * 40);
      data[i + 3] = Math.min(
        255,
        Math.max(0, 245 * density * Math.min(1, r / 3, (PDS70_RADIUS_AU - r) / 6)),
      );
    }
  }
  const texture = new DataTexture(data, w, h);
  texture.wrapS = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createPds70Disk() {
  const root = new Group();
  const map = scatteringMap();
  const rings = 32,
    segments = 192;
  // A midplane and two flared scattering surfaces share one polar map.
  for (const layer of [-1, 0, 1]) {
    const vertices: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    for (let j = 0; j <= rings; j++) {
      const t = j / rings,
        r = t * PDS70_RADIUS_AU * AU_DISPLAY_UNITS;
      for (let i = 0; i <= segments; i++) {
        const a = (tau * i) / segments;
        vertices.push(r * Math.cos(a), r * layer * 0.045 * t ** 0.6, r * Math.sin(a));
        uv.push(i / segments, t);
        const p = j * (segments + 1) + i;
        if (i < segments && j < rings)
          indices.push(p, p + 1, p + segments + 1, p + 1, p + segments + 2, p + segments + 1);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    const material = applyLocalObjectPrecision(
      new MeshBasicNodeMaterial({
        map,
        side: DoubleSide,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    material.forceSinglePass = true;
    const mesh = new Mesh(geometry, material);
    mesh.userData.weight = layer === 0 ? 0.68 : 0.22;
    root.add(mesh);
  }
  return {
    root,
    update(opacity: number) {
      root.visible = opacity > 0.002;
      for (const mesh of root.children)
        (mesh as Mesh<BufferGeometry, MeshBasicNodeMaterial>).material.opacity =
          opacity * mesh.userData.weight;
    },
    dispose() {
      map.dispose();
      for (const child of root.children) {
        const mesh = child as Mesh<BufferGeometry, MeshBasicNodeMaterial>;
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      root.removeFromParent();
    },
  };
}
