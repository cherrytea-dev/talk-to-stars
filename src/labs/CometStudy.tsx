import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { applyDustAppearance, type CometDisplayMode } from "./comet/dustAppearance";
import { makeDustSnapshot } from "./comet/dustModel";
import { DustInterpolation } from "../features/solar/dustInterpolation";
import { CometDustVolume } from "../engine/rendering/cometDustVolume";
import "./cometStudy.css";

function updateComaOpacity(
  materials: THREE.PointsMaterial[],
  dust: THREE.Material | THREE.Material[],
  opacity: number,
) {
  for (const material of materials) if (material !== dust) material.opacity = opacity;
}

// The coma and tails are deterministic illustrations, not observed measurements.
function randomGenerator() {
  let seed = 1407;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function CometStudy({
  activity,
  view,
  dustMode,
  epoch,
}: {
  activity: number;
  view: "tail" | "nucleus";
  dustMode: CometDisplayMode;
  epoch: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState(false);
  const cameraRef = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls } | null>(
    null,
  );
  const materialsRef = useRef<THREE.PointsMaterial[]>([]);
  const dustRef = useRef<THREE.Points | null>(null);
  const dustHazeRef = useRef<THREE.Points | null>(null);
  const initialActivity = useRef(activity);
  const epochRef = useRef(epoch);
  const modeRef = useRef(dustMode);
  const activityRef = useRef(activity);
  useEffect(() => { epochRef.current = epoch; }, [epoch]);
  useEffect(() => { modeRef.current = dustMode; }, [dustMode]);
  useEffect(() => { activityRef.current = activity; }, [activity]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(3.4, 3.2, 21);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(3.4, 0, 0);
    cameraRef.current = { camera, controls };
    scene.add(new THREE.AmbientLight(0x9ca5b5, 0.55));
    const sun = new THREE.DirectionalLight(0xffe6c6, 3);
    sun.position.set(-5, 2, 3);
    scene.add(sun);
    const nucleus = new THREE.Group();
    scene.add(nucleus);
    let cancelled = false;
    const material = new THREE.MeshStandardMaterial({ color: 0x403b37, roughness: 1 });
    const disposeObject = (object: THREE.Object3D) => {
      object.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          for (const item of materials) item.dispose();
        }
      });
    };
    new GLTFLoader().load(
      "/assets/comet-67p/67p-navcam.glb",
      (gltf) => {
        if (cancelled) {
          disposeObject(gltf.scene);
          return;
        }
        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const old = child.material;
            child.material = material;
            if (Array.isArray(old)) old.forEach((item) => item.dispose());
            else old.dispose();
          }
        });
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const scale = 0.8 / Math.max(size.x, size.y, size.z);
        gltf.scene.position.copy(center).multiplyScalar(-1);
        const scaled = new THREE.Group();
        scaled.scale.setScalar(scale);
        scaled.add(gltf.scene);
        nucleus.add(scaled);
      },
      undefined,
      () => {
        if (!cancelled) setLoadError(true);
      },
    );

    const random = randomGenerator();
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const context = sprite.getContext("2d")!;
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.65)");
    gradient.addColorStop(0.3, "rgba(255,255,255,0.2)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(sprite);
    const clouds: THREE.Points[] = [];
    function cloud(
      count: number,
      color: number,
      size: number,
      sample: () => [number, number, number],
    ) {
      const values = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) values.set(sample(), i * 3);
      const points = new THREE.Points(
        new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(values, 3)),
        new THREE.PointsMaterial({
          color,
          size,
          map: texture,
          transparent: true,
          opacity: initialActivity.current * 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      materialsRef.current.push(points.material as THREE.PointsMaterial);
      clouds.push(points);
      scene.add(points);
      return points;
    }
    const normal = () => random() + random() + random() + random() - 2;
    cloud(2200, 0xc5ead8, 0.28, () => {
      const radius = Math.pow(random(), 1.9) * 1.6;
      const angle = random() * Math.PI * 2,
        z = random() * 2 - 1;
      return [
        radius * Math.sqrt(1 - z * z) * Math.cos(angle),
        radius * Math.sqrt(1 - z * z) * Math.sin(angle),
        radius * z,
      ];
    });
    const dust = cloud(5000, 0xe9c9a0, 0.065, () => [0, 0, 0]);
    dust.frustumCulled = false;
    dustRef.current = dust;
    const hazeMaterial = new THREE.PointsMaterial({
      color: 0xe9c9a0,
      size: 1.25,
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haze = new THREE.Points(dust.geometry, hazeMaterial);
    haze.frustumCulled = false;
    dustHazeRef.current = haze;
    scene.add(haze);
    const volume = new CometDustVolume();
    scene.add(volume.root);
    const snapshots = new DustInterpolation((day) => makeDustSnapshot(day));
    let displayEpoch = epochRef.current;
    let previousFrame = performance.now();
    cloud(2600, 0x6ab8ff, 0.15, () => {
      const t = Math.pow(random(), 1.4);
      return [t * 9, t * 0.45 + normal() * (0.08 + t * 0.25), normal() * (0.08 + t * 0.2)];
    });
    const resize = () => {
      const { clientWidth, clientHeight } = host;
      if (!clientWidth || !clientHeight) return;
      renderer.setSize(clientWidth, clientHeight);
      camera.aspect = clientWidth / clientHeight;
      if (clientWidth <= 840) {
        camera.setViewOffset(
          clientWidth,
          clientHeight,
          0,
          clientHeight * 0.22,
          clientWidth,
          clientHeight,
        );
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    let frame = 0;
    const render = (now = performance.now()) => {
      frame = requestAnimationFrame(render);
      const dt = Math.min(0.1, Math.max(0, (now - previousFrame) / 1000));
      previousFrame = now;
      const delta = epochRef.current - displayEpoch;
      displayEpoch = Math.abs(delta) > 5 ? epochRef.current : displayEpoch + delta * Math.min(1, dt * 12);
      const positions = snapshots.at(displayEpoch, 5, -100, 100);
      if (positions) {
        const attribute = dust.geometry.getAttribute("position") as THREE.BufferAttribute;
        attribute.array.set(positions);
        attribute.needsUpdate = true;
        volume.root.visible = modeRef.current === "visual";
        if (volume.root.visible) volume.update(positions, camera, 1.15, activityRef.current * 0.07);
      }
      nucleus.rotation.y += 0.0015;
      controls.update();
      renderer.render(scene, camera);
    };
    render();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      cancelled = true;
      cameraRef.current = null;
      disposeObject(nucleus);
      material.dispose();
      for (const points of clouds) {
        points.geometry.dispose();
        (points.material as THREE.Material).dispose();
      }
      dustRef.current = null;
      dustHazeRef.current = null;
      volume.dispose();
      hazeMaterial.dispose();
      materialsRef.current = [];
      texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  useEffect(() => {
    const dust = dustRef.current;
    const haze = dustHazeRef.current;
    if (!dust || !haze) return;
    updateComaOpacity(
      materialsRef.current,
      dust.material,
      activity * (dustMode === "visual" ? 0.2 : 0.42),
    );
    applyDustAppearance(
      dust.material as THREE.PointsMaterial,
      haze.material as THREE.PointsMaterial,
      dustMode,
      activity,
    );
  }, [dustMode, activity]);
  useEffect(() => {
    const current = cameraRef.current;
    if (!current) return;
    if (view === "nucleus") {
      current.controls.target.set(0, 0, 0);
      current.camera.position.set(1.2, 0.9, 2.8);
    } else {
      current.controls.target.set(3.4, 0, 0);
      current.camera.position.set(3.4, 3.2, 21);
    }
    current.controls.update();
  }, [view]);
  return (
    <>
      <div
        ref={hostRef}
        className="visual-lab__canvas comet-study__canvas"
        role="img"
        aria-label="67P nucleus with dust tail, illustrative coma and blue ion tail; sunlight arrives from the left"
      />
      {loadError && (
        <p className="comet-study__error" role="alert">
          67P nucleus model could not be loaded.
        </p>
      )}
    </>
  );
}

export function CometStudyControls({
  activity,
  onActivityChange,
  onViewChange,
  dustMode,
  onDustModeChange,
  epoch,
  onEpochChange,
  playing,
  onPlayingChange,
}: {
  activity: number;
  onActivityChange: (value: number) => void;
  onViewChange: (view: "tail" | "nucleus") => void;
  dustMode: CometDisplayMode;
  onDustModeChange: (mode: CometDisplayMode) => void;
  epoch: number;
  onEpochChange: (days: number) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
}) {
  return (
    <section className="visual-lab__tuning">
      <p className="eyebrow">67P · OBSERVED NUCLEUS</p>
      <div className="visual-lab__object-grid">
        <button type="button" onClick={() => onViewChange("nucleus")}>
          Nucleus close-up
        </button>
        <button type="button" onClick={() => onViewChange("tail")}>
          Tail overview
        </button>
      </div>
      <p className="visual-lab__hint">
        Nucleus shape: ESA/Rosetta/NAVCAM, CC BY-SA 3.0 IGO, adapted from Hartwell Fong’s
        conversion. Surface colour, lighting and rotation are illustrative.
      </p>
      <p className="eyebrow">DUST TAIL STUDY</p>
      <button type="button" className="secondary-button" onClick={() => onPlayingChange(!playing)}>
        {playing ? "Ⅱ Pause tail motion" : "▶ Play tail motion"}
      </button>
      <div className="visual-lab__object-grid">
        <button
          type="button"
          className={dustMode === "scientific" ? "is-active" : ""}
          onClick={() => onDustModeChange("scientific")}
        >
          Scientific · particles
        </button>
        <button
          type="button"
          className={dustMode === "visual" ? "is-active" : ""}
          onClick={() => onDustModeChange("visual")}
        >
          Visual · soft dust
        </button>
      </div>
      <label>
        <span>Days from 2015 perihelion</span>
        <output>
          {epoch > 0 ? "+" : ""}
          {epoch.toFixed(1)} d
        </output>
        <input
          type="range"
          min="-100"
          max="100"
          step="1"
          value={epoch}
          onChange={(event) => onEpochChange(Number(event.target.value))}
        />
      </label>
      <p className="visual-lab__hint">
        Both views use the same modeled dust distribution. Visual uses soft overlapping 3D dust layers; Scientific shows
        individual samples. Trajectories use a two-body 67P orbit and solar radiation pressure (β
        0.02–0.5), adapted from Balodis and Jasmonts. Emission over 80 days and ejection speeds are
        assumed; the nucleus is greatly enlarged. No planetary perturbations or observed brightness
        calibration.
      </p>
      <p className="eyebrow">DISPLAY VISIBILITY</p>
      <label>
        <span>Coma and tails</span>
        <output>{Math.round(activity * 100)}%</output>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={activity}
          onChange={(event) => onActivityChange(Number(event.target.value))}
        />
      </label>
      <p className="visual-lab__hint">
        Sunlight arrives from the left. The blue ion tail points approximately away from the Sun;
        the warm dust tail curves as grains follow different orbits. Drag to orbit · wheel to zoom.
      </p>
      <p className="visual-lab__hint">
        Coma and ion tail are illustrative. Colours, brightness and the nucleus-to-tail scale are
        not calibrated observations. The visibility slider does not change physical production.
      </p>
      <div className="source-links visual-lab__hint">
        <a href="https://github.com/dot361/comet_tail_simulation" target="_blank" rel="noreferrer">
          Dust simulator source · MIT ↗
        </a>
        <a href="/assets/comet-67p/ATTRIBUTION.md" target="_blank" rel="noreferrer">
          67P model credit and license ↗
        </a>
        <a
          href="https://science.nasa.gov/learn/basics-of-space-flight/chapter1-3/"
          target="_blank"
          rel="noreferrer"
        >
          NASA · comet tails ↗
        </a>
      </div>
    </section>
  );
}
