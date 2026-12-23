import * as THREE from "three";
import {
  INK,
  LIME,
  LITE,
  NOISE,
  OUTPUT,
  seededRandom,
  setProjection,
  trackPointer,
  type SceneContext,
  type SceneHandle,
} from "../shared";

interface Lantern {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
}

const STREET_WIDTH = 6.8;
const ROWS = 10;
const SAG = 0.45;
const RIB_POINTS = LITE ? 60 : 105;

/** Arqonning osilib turgan balandligi; u: chapdan o'ngga 0..1. */
const ropeHeight = (u: number) => 3.86 - SAG * 4 * u * (1 - u);
const rowDepth = (row: number) => -2.1 - row * 1.9;

function placeLanterns(random: () => number): Lantern[] {
  const lanterns: Lantern[] = [
    { x: -1.45, y: 3.15, z: -0.75, size: 1.15, phase: 0.2 },
    { x: 1.62, y: 3.3, z: -1, size: 1.1, phase: 0.7 },
  ];
  for (let row = 0; row < ROWS; row++) {
    const count = row % 2 ? 5 : 6;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      lanterns.push({
        x: (u - 0.5) * STREET_WIDTH,
        y: ropeHeight(u),
        z: rowDepth(row) + (random() - 0.5) * 0.3,
        size: 1,
        phase: random(),
      });
    }
  }
  return lanterns;
}

/** Qovurg'ali qog'oz fonus shakli. */
function createPaper(lanterns: Lantern[]) {
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= RIB_POINTS; i++) {
    const a = -1 + (2 * i) / RIB_POINTS;
    const body = Math.sqrt(
      Math.max(0, 1 - Math.pow(Math.abs(a) * 0.93, 3.2))
    );
    const rib = 0.012 * Math.sqrt(Math.abs(Math.cos(a * Math.PI * 7.5)));
    profile.push(new THREE.Vector2(0.25 * body + rib - 0.01, a * 0.27));
  }
  const geometry = new THREE.LatheGeometry(profile, LITE ? 24 : 40);
  geometry.setAttribute(
    "phase",
    new THREE.InstancedBufferAttribute(
      new Float32Array(lanterns.map((lantern) => lantern.phase)),
      1
    )
  );
  return geometry;
}

function createPaperMaterial(time: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { lime: { value: LIME }, ink: { value: INK }, time },
    vertexShader: /* glsl */ `
      attribute float phase;
      uniform float time;
      varying vec3 vNormal2, vView, vLocal;
      varying float flicker, depth;
      void main() {
        vLocal = position;
        mat4 world = modelMatrix * instanceMatrix;
        vNormal2 = normalize(mat3(viewMatrix) * mat3(world) * normal);
        vec4 p = viewMatrix * world * vec4(position, 1.);
        vView = p.xyz;
        depth = -p.z;
        flicker = .93 + .07 * sin(time * 2.3 + phase * 9.)
          * sin(time * 1.1 + phase * 5.);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 lime, ink;
      varying vec3 vNormal2, vView, vLocal;
      varying float flicker, depth;
      void main() {
        float facing = max(dot(normalize(vNormal2), normalize(-vView)), 0.);
        float heart = 1. - smoothstep(0., .30, abs(vLocal.y + .05));
        float rib = .86 + .14 * cos(vLocal.y * 3.14159 * 15. / .27);
        float k = (.20 + .62 * heart * facing + .30 * facing) * flicker * rib;
        vec3 shade = lime * vec3(.30, .42, .10);
        vec3 color = mix(shade, lime, smoothstep(.15, .8, k)) * (.35 + k);
        color += vec3(.5, .5, .3) * pow(heart * facing, 5.) * .35;
        color = mix(color, ink, smoothstep(9., 36., depth) * .72);
        gl_FragColor = vec4(color, 1.);${OUTPUT}
      }`,
  });
}

/** Do'kon oynasi: xira yoritilgan javon va idishlar. */
function createWindowMaterial(light: number, seed: number) {
  return new THREE.ShaderMaterial({
    uniforms: { light: { value: light }, seed: { value: seed } },
    vertexShader: /* glsl */ `
      varying vec2 vUv2;
      varying float depth;
      void main() {
        vUv2 = uv;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        depth = -p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `${NOISE}
      uniform float light, seed;
      varying vec2 vUv2;
      varying float depth;
      void main() {
        vec2 grid = vec2(vUv2.x * 8., vUv2.y * 3.);
        vec2 cell = floor(grid), f = fract(grid);
        float tall = .25 + .3 * hash(cell + seed);
        float shoulder = max(0., (f.y - tall * .6) / (tall * .4));
        float half_ = .42 * sqrt(max(0., 1. - shoulder * shoulder));
        float jar = smoothstep(tall, tall - .05, f.y)
          * smoothstep(half_, half_ - .08, abs(f.x - .5));
        float k = (.05 + .26 * pow(vUv2.y, 1.6)) * light;
        float glass = k * (.10 + .7 * hash(cell * 3.1 + seed))
          * (1.1 - .9 * abs(f.x - .42));
        k = mix(k, glass, jar) * (step(.07, f.y) * .9 + .1);
        k *= smoothstep(0., .04, vUv2.x) * smoothstep(1., .96, vUv2.x);
        k *= 1. - .6 * smoothstep(8., 28., depth);
        gl_FragColor = vec4(vec3(k), 1.);${OUTPUT}
      }`,
  });
}

function createStreet(scene: THREE.Scene, random: () => number) {
  const wall = new THREE.MeshStandardMaterial({
    color: 0x1a1a1c,
    roughness: 0.8,
  });
  const counter = new THREE.MeshStandardMaterial({
    color: 0x0c0c0d,
    roughness: 0.6,
  });
  const box = new THREE.BoxGeometry();
  const add = (
    material: THREE.Material,
    position: [number, number, number],
    size: [number, number, number]
  ) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(...position);
    mesh.scale.set(...size);
    scene.add(mesh);
    return mesh;
  };
  for (const side of [-1, 1]) {
    add(wall, [side * 4.5, 3.5, -12], [1.4, 8, 30]);
    for (let z = 0; z < 24; z += 1.7) {
      const glass = createWindowMaterial(0.25 + random() * 0.75, random() * 40);
      add(glass, [side * 3.72, 1.3, -z], [0.06, 0.95, 1.15]);
      add(counter, [side * 3.4, 0.45, -z], [0.8, 0.9, 1.6]);
      const awning = add(wall, [side * 3.15, 2.12, -z], [1.15, 0.05, 1.62]);
      awning.rotation.z = -side * 0.3;
    }
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 40),
    new THREE.MeshStandardMaterial({
      color: 0x101012,
      roughness: 0.22,
      metalness: 0.4,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -14;
  scene.add(floor);
}

export function createLanterns({ canvas }: SceneContext): SceneHandle {
  const scene = new THREE.Scene();
  scene.background = INK;
  scene.fog = new THREE.Fog(INK, 6, 34);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
  const random = seededRandom(23);
  const lanterns = placeLanterns(random);
  createStreet(scene, random);

  const time = { value: 0 };
  const dark = new THREE.MeshStandardMaterial({
    color: 0x050506,
    roughness: 0.4,
  });
  const parts = [
    { geometry: createPaper(lanterns), material: createPaperMaterial(time) },
    {
      geometry: new THREE.CylinderGeometry(0.125, 0.13, 0.06, 40).translate(0, 0.275, 0),
      material: dark,
    },
    {
      geometry: new THREE.CylinderGeometry(0.125, 0.12, 0.06, 40).translate(0, -0.275, 0),
      material: dark,
    },
    {
      geometry: new THREE.CylinderGeometry(0.012, 0.03, 0.26, 12).translate(0, -0.43, 0),
      material: dark,
    },
  ].map(({ geometry, material }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, lanterns.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  for (let row = 0; row < ROWS; row++) {
    const points = Array.from({ length: 31 }, (_, i) => {
      const u = i / 30;
      return new THREE.Vector3(
        (u - 0.5) * STREET_WIDTH,
        ropeHeight(u),
        rowDepth(row)
      );
    });
    const curve = new THREE.CatmullRomCurve3(points);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.006, 5), dark));
  }

  const lights = [-3, -8, -14].map((z) => {
    const light = new THREE.PointLight(LIME, 16, 9, 1.6);
    light.position.set(0, 3.1, z);
    scene.add(light);
    return light;
  });

  const pointer = trackPointer(canvas);
  const dummy = new THREE.Object3D();

  return {
    scene,
    camera,
    update(frame) {
      const { time: t, delta, width, height } = frame;
      time.value = t;
      pointer.update(delta);

      lanterns.forEach(({ x, y, z, size, phase }, i) => {
        const wind = Math.sin(t * 0.9 - x * 0.5 + z * 0.35);
        const side = 0.1 * wind + 0.045 * Math.sin(t * 2.1 + phase * 20);
        const forth = 0.07 * Math.sin(t * 1.3 + phase * 30);
        const drop = 0.33 * size;
        dummy.rotation.set(forth, phase * 6 + side * 0.6, side);
        dummy.scale.setScalar(size);
        dummy.position.set(
          x + Math.sin(side) * drop,
          y - Math.cos(side) * drop,
          z - Math.sin(forth) * drop
        );
        dummy.updateMatrix();
        for (const part of parts) part.setMatrixAt(i, dummy.matrix);
      });
      for (const part of parts) part.instanceMatrix.needsUpdate = true;
      lights.forEach((light, i) => {
        light.intensity = 15 + 1.5 * Math.sin(t * 2 + i * 2);
      });

      const { x } = pointer.smooth;
      camera.position.set(
        x * 0.9 + Math.sin(t * 0.17) * 0.22,
        1.5 + Math.sin(t * 0.23) * 0.06,
        1.75 - 0.35 * Math.sin(t * 0.11)
      );
      camera.lookAt(x * 0.3, 2.35, -4);
      setProjection(camera, width > height ? 50 : 62, frame);
    },
    dispose: pointer.dispose,
  };
}
