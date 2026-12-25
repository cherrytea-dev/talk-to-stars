import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";

interface WavingCat {
  group: Group;
  paw: Group;
  phase: number;
}

const TERRAIN_WIDTH = 92;
const TERRAIN_DEPTH = 72;

export class KotikaLandingScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(48, 1, 0.1, 180);
  private readonly cats: WavingCat[] = [];
  private readonly resizeObserver: ResizeObserver;
  private animationFrame = 0;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.container.append(this.renderer.domElement);

    this.scene.background = new Color("#d66f65");
    this.scene.fog = new Fog("#d78269", 35, 105);
    this.camera.position.set(0, 6.4, 17.5);
    this.camera.lookAt(0, 3.2, -9);

    this.buildScene();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.resize();
    this.render(0);
  }

  getGreetingPositions() {
    this.camera.updateMatrixWorld();
    return this.cats.map(({ group }) => {
      const point = group.localToWorld(new Vector3(0, 3.8, 0)).project(this.camera);
      return { left: (point.x + 1) * 50 + "%", top: (1 - point.y) * 50 + "%" };
    });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh) && !(object instanceof InstancedMesh)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private buildScene() {
    this.scene.add(this.createSky());
    this.scene.add(new HemisphereLight("#ffd9b0", "#435f43", 2.25));

    const sunsetLight = new DirectionalLight("#ffb06b", 3.2);
    sunsetLight.position.set(-12, 18, 9);
    this.scene.add(sunsetLight);

    this.scene.add(this.createEaredSun());
    this.scene.add(this.createTerrain());
    this.scene.add(this.createFields());
    this.scene.add(this.createHills());
    this.scene.add(this.createForest());
    this.scene.add(this.createClouds());
    this.scene.add(this.createCottage());
    this.scene.add(this.createFence());

    const gingerCat = this.createCat("#d9783b", "#ffe1b0", 0);
    gingerCat.group.position.set(2.2, 0.05, -3.6);
    gingerCat.group.rotation.y = -0.08;
    this.scene.add(gingerCat.group);
    this.cats.push(gingerCat);

    const creamCat = this.createCat("#d9b58f", "#734633", Math.PI);
    creamCat.group.position.set(4.2, 0.02, -4.35);
    creamCat.group.scale.setScalar(0.9);
    creamCat.group.rotation.y = -0.18;
    this.scene.add(creamCat.group);
    this.cats.push(creamCat);
  }

  private createSky() {
    const geometry = new SphereGeometry(130, 32, 18);
    const material = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new Color("#26365c") },
        middleColor: { value: new Color("#bd5f6b") },
        horizonColor: { value: new Color("#ffb267") },
      },
      vertexShader: `
        varying float vHeight;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vHeight = normalize(worldPosition.xyz).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        varying float vHeight;
        void main() {
          float horizonMix = smoothstep(-0.08, 0.28, vHeight);
          float topMix = smoothstep(0.24, 0.82, vHeight);
          vec3 color = mix(horizonColor, middleColor, horizonMix);
          color = mix(color, topColor, topMix);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    return new Mesh(geometry, material);
  }

  private createEaredSun() {
    const group = new Group();
    group.position.set(-17, 8.4, -38);
    const material = new MeshStandardMaterial({
      color: "#ffd27a",
      emissive: "#ff8b48",
      emissiveIntensity: 2.4,
      roughness: 0.78,
    });
    const orb = new Mesh(new SphereGeometry(3.9, 32, 20), material);
    group.add(orb);

    for (const x of [-2.45, 2.45]) {
      const ear = new Mesh(new ConeGeometry(1.5, 3.5, 3), material);
      ear.position.set(x, 3.35, 0);
      ear.rotation.z = x < 0 ? 0.18 : -0.18;
      group.add(ear);
    }

    const glow = new PointLight("#ff9f5b", 150, 85, 1.5);
    glow.position.set(0, 0, 7);
    group.add(glow);
    return group;
  }

  private createTerrain() {
    const geometry = new PlaneGeometry(TERRAIN_WIDTH, TERRAIN_DEPTH, 48, 36);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.getAttribute("position") as BufferAttribute;
    const colors: number[] = [];
    const nearColor = new Color("#496b43");
    const farColor = new Color("#7f874f");
    const color = new Color();

    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      const z = positions.getZ(index);
      const roll = Math.sin(x * 0.16) * 0.22 + Math.cos(z * 0.13) * 0.3;
      const distantRise = Math.max(0, (-z - 16) * 0.055);
      positions.setY(index, roll + distantRise - 0.45);
      const mix = Math.min(1, Math.max(0, (-z + 8) / 50));
      color.copy(nearColor).lerp(farColor, mix);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return new Mesh(
      geometry,
      new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    );
  }

  private createFields() {
    const group = new Group();
    const stripeColors = ["#a98a45", "#c59f54", "#886f3c"];
    for (let row = 0; row < 12; row += 1) {
      const stripe = new Mesh(
        new BoxGeometry(24, 0.04, 0.52),
        new MeshStandardMaterial({ color: stripeColors[row % stripeColors.length], roughness: 1 }),
      );
      stripe.position.set(-15, -0.02 + row * 0.006, -6.5 - row * 1.03);
      stripe.rotation.y = -0.05;
      group.add(stripe);
    }

    const grassGeometry = new ConeGeometry(0.045, 0.42, 3);
    const grassMaterial = new MeshStandardMaterial({ color: "#76904c", roughness: 1 });
    const grass = new InstancedMesh(grassGeometry, grassMaterial, 240);
    const blade = new Object3D();
    for (let index = 0; index < 240; index += 1) {
      const x = -9 + ((index * 37) % 180) / 10;
      const z = 2 - ((index * 53) % 165) / 10;
      if (x > -5 && x < 7 && z < -1 && z > -12) {
        blade.position.set(x + 12, -0.12, z - 5);
      } else {
        blade.position.set(x, -0.12, z);
      }
      blade.rotation.y = index * 1.73;
      blade.scale.setScalar(0.65 + (index % 7) * 0.07);
      blade.updateMatrix();
      grass.setMatrixAt(index, blade.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
    group.add(grass);
    return group;
  }

  private createHills() {
    const group = new Group();
    const material = new MeshStandardMaterial({
      color: "#596747",
      roughness: 1,
      flatShading: true,
    });
    const hills = [
      [-26, 2.5, -31, 18, 6, 9],
      [5, 3.2, -38, 24, 8, 10],
      [31, 2.4, -29, 17, 5, 8],
    ] as const;
    hills.forEach(([x, y, z, sx, sy, sz]) => {
      const hill = new Mesh(new IcosahedronGeometry(1, 2), material);
      hill.position.set(x, y, z);
      hill.scale.set(sx, sy, sz);
      group.add(hill);
    });
    return group;
  }

  private createForest() {
    const group = new Group();
    const trunkMaterial = new MeshStandardMaterial({ color: "#5e3d2a", roughness: 1 });
    const crownMaterials = ["#294d3e", "#355b42", "#466a45"].map(
      (color) => new MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
    );

    for (let index = 0; index < 42; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const x = side * (11 + ((index * 7) % 19));
      const z = -7 - ((index * 11) % 26);
      const scale = 0.75 + (index % 5) * 0.12;
      const tree = new Group();
      const trunk = new Mesh(new CylinderGeometry(0.16, 0.24, 1.8, 6), trunkMaterial);
      trunk.position.y = 0.65;
      tree.add(trunk);
      const crown = new Mesh(new ConeGeometry(1.35, 4.2, 7), crownMaterials[index % 3]);
      crown.position.y = 2.85;
      tree.add(crown);
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);
      group.add(tree);
    }
    return group;
  }

  private createClouds() {
    const group = new Group();
    const material = new MeshStandardMaterial({ color: "#f3b4a4", roughness: 1 });
    const clouds = [
      [-12, 15, -29, 1.3],
      [11, 17, -34, 1.7],
      [25, 12.5, -30, 1.1],
    ] as const;
    clouds.forEach(([x, y, z, scale]) => {
      const cloud = new Group();
      for (let puff = 0; puff < 5; puff += 1) {
        const sphere = new Mesh(new IcosahedronGeometry(1, 1), material);
        sphere.position.set((puff - 2) * 1.25, Math.sin(puff * 1.8) * 0.45, 0);
        sphere.scale.set(1.55, 0.72, 0.65);
        cloud.add(sphere);
      }
      cloud.position.set(x, y, z);
      cloud.scale.setScalar(scale);
      group.add(cloud);
    });
    return group;
  }

  private createCottage() {
    const group = new Group();
    group.position.set(-3.2, 0, -8.1);
    const wallMaterial = new MeshStandardMaterial({ color: "#b36c45", roughness: 0.95 });
    const timberMaterial = new MeshStandardMaterial({ color: "#4b3028", roughness: 1 });
    const roofMaterial = new MeshStandardMaterial({ color: "#5b3440", roughness: 1 });
    const lightMaterial = new MeshStandardMaterial({
      color: "#ffd47c",
      emissive: "#ff9b45",
      emissiveIntensity: 1.8,
    });

    const walls = new Mesh(new BoxGeometry(6.3, 3.5, 4.4), wallMaterial);
    walls.position.y = 1.55;
    group.add(walls);

    const roof = new Mesh(new ConeGeometry(4.85, 2.7, 4), roofMaterial);
    roof.position.y = 4.35;
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.78;
    group.add(roof);

    const door = new Mesh(new BoxGeometry(1.25, 2.35, 0.12), timberMaterial);
    door.position.set(0.1, 1.16, 2.25);
    group.add(door);

    for (const x of [-2.05, 2.05]) {
      const window = new Mesh(new BoxGeometry(1.15, 1.05, 0.14), lightMaterial);
      window.position.set(x, 1.9, 2.27);
      group.add(window);
      const crossVertical = new Mesh(new BoxGeometry(0.08, 1.08, 0.16), timberMaterial);
      crossVertical.position.copy(window.position);
      crossVertical.position.z += 0.03;
      group.add(crossVertical);
      const crossHorizontal = new Mesh(new BoxGeometry(1.18, 0.08, 0.16), timberMaterial);
      crossHorizontal.position.copy(window.position);
      crossHorizontal.position.z += 0.03;
      group.add(crossHorizontal);
    }

    const chimney = new Mesh(new BoxGeometry(0.75, 2.1, 0.75), timberMaterial);
    chimney.position.set(1.7, 4.5, -0.7);
    group.add(chimney);

    const porchLight = new PointLight("#ffb45c", 35, 9, 2);
    porchLight.position.set(0, 2.35, 3.1);
    group.add(porchLight);
    return group;
  }

  private createFence() {
    const group = new Group();
    const material = new MeshStandardMaterial({ color: "#ad875e", roughness: 1 });
    const postGeometry = new BoxGeometry(0.13, 1.05, 0.13);
    const railGeometry = new BoxGeometry(1.65, 0.11, 0.1);
    for (let index = 0; index < 11; index += 1) {
      const post = new Mesh(postGeometry, material);
      post.position.set(-9.8 + index * 1.65, 0.25, -2.1);
      group.add(post);
      if (index < 10) {
        for (const y of [0.16, 0.55]) {
          const rail = new Mesh(railGeometry, material);
          rail.position.set(-8.98 + index * 1.65, y, -2.1);
          group.add(rail);
        }
      }
    }
    return group;
  }

  private createCat(furColor: string, accentColor: string, phase: number) {
    const group = new Group();
    const fur = new MeshStandardMaterial({ color: furColor, roughness: 0.9, flatShading: true });
    const accent = new MeshStandardMaterial({ color: accentColor, roughness: 0.9 });
    const dark = new MeshStandardMaterial({ color: "#342423", roughness: 0.8 });

    const body = new Mesh(new CapsuleGeometry(0.55, 0.9, 5, 9), fur);
    body.position.y = 1.6;
    group.add(body);

    const belly = new Mesh(new SphereGeometry(0.38, 12, 8), accent);
    belly.scale.set(0.9, 1.25, 0.35);
    belly.position.set(0, 1.55, 0.48);
    group.add(belly);

    const head = new Mesh(new SphereGeometry(0.7, 14, 10), fur);
    head.position.y = 2.78;
    group.add(head);
    for (const x of [-0.38, 0.38]) {
      const ear = new Mesh(new ConeGeometry(0.25, 0.58, 3), fur);
      ear.position.set(x, 3.38, 0);
      ear.rotation.z = x < 0 ? 0.15 : -0.15;
      group.add(ear);
    }

    for (const x of [-0.23, 0.23]) {
      const eye = new Mesh(new SphereGeometry(0.075, 8, 6), dark);
      eye.position.set(x, 2.88, 0.65);
      group.add(eye);
    }
    const muzzle = new Mesh(new SphereGeometry(0.22, 10, 7), accent);
    muzzle.scale.set(1.35, 0.75, 0.58);
    muzzle.position.set(0, 2.6, 0.66);
    group.add(muzzle);
    const nose = new Mesh(new ConeGeometry(0.08, 0.12, 3), dark);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.69, 0.82);
    group.add(nose);

    for (const x of [-0.28, 0.28]) {
      const leg = new Mesh(new CylinderGeometry(0.14, 0.18, 0.95, 7), fur);
      leg.position.set(x, 0.5, 0);
      group.add(leg);
      const foot = new Mesh(new SphereGeometry(0.22, 9, 6), accent);
      foot.scale.set(1, 0.55, 1.45);
      foot.position.set(x, 0.07, 0.18);
      group.add(foot);
    }

    const restingPaw = new Group();
    restingPaw.position.set(-0.48, 2.08, 0);
    restingPaw.rotation.z = -0.38;
    const restingArm = new Mesh(new CylinderGeometry(0.13, 0.16, 0.82, 7), fur);
    restingArm.position.y = -0.4;
    restingPaw.add(restingArm);
    group.add(restingPaw);

    const wavingPaw = new Group();
    wavingPaw.position.set(0.48, 2.1, 0);
    wavingPaw.rotation.z = 2.2;
    const wavingArm = new Mesh(new CylinderGeometry(0.13, 0.16, 0.9, 7), fur);
    wavingArm.position.y = -0.43;
    wavingPaw.add(wavingArm);
    const pawTip = new Mesh(new SphereGeometry(0.18, 9, 6), accent);
    pawTip.position.y = -0.88;
    wavingPaw.add(pawTip);
    group.add(wavingPaw);

    const tailCurve = new CatmullRomCurve3([
      new Vector3(-0.42, 1.15, -0.2),
      new Vector3(-0.9, 1.3, -0.35),
      new Vector3(-1.05, 1.85, -0.1),
      new Vector3(-0.76, 2.12, 0.05),
    ]);
    const tail = new Mesh(new TubeGeometry(tailCurve, 14, 0.11, 6, false), fur);
    group.add(tail);

    return { group, paw: wavingPaw, phase };
  }

  private resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private render = (time: number) => {
    if (this.disposed) return;
    this.cats.forEach(({ paw, phase }) => {
      paw.rotation.z = 2.18 + Math.sin(time * 0.004 + phase) * 0.16;
    });
    this.renderer.render(this.scene, this.camera);
    this.animationFrame = requestAnimationFrame(this.render);
  };
}
