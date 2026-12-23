import * as THREE from "three";

/**
 * Telefon va planshet: kamroq uchburchak, soddaroq shovqin va 30 kadr/s.
 * Bu fayl faqat brauzerda, dinamik import orqali yuklanadi.
 */
export const LITE = window.matchMedia(
  "(max-width: 767px), (pointer: coarse)"
).matches;

/** Palitra: qora, oq va laym. Sahnalarda boshqa rang ishlatilmaydi. */
export const LIME = new THREE.Color("#c6f432");
export const INK = new THREE.Color("#0b0b0c");

export type SceneName =
  | "globe"
  | "voice"
  | "ocean"
  | "lanterns"
  | "mountain"
  | "ball";

/** Ovoz sahnasi har kadrda shu qiymatlarni o'qiydi (React qayta chizmaydi). */
export interface VoiceState {
  voice: number;
  /** 0 dan 1 gacha: yozuvning qancha qismi tinglangan. */
  progress: number;
  playing: boolean;
}

export interface SceneContext {
  canvas: HTMLCanvasElement;
  /** Yaltiroq materiallar uchun studiya yorug'ligi. */
  environment: THREE.Texture;
  voice?: { current: VoiceState };
}

export interface Frame {
  time: number;
  delta: number;
  width: number;
  height: number;
}

export interface SceneHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(frame: Frame): void;
  dispose?(): void;
}

export type SceneFactory = (
  context: SceneContext
) => SceneHandle | Promise<SceneHandle>;

/** Shader oxirida: chiziqli rangni ekran rangiga o'tkazadi. */
export const OUTPUT = "\n#include <colorspace_fragment>\n";

export const NOISE = /* glsl */ `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < ${LITE ? 3 : 5}; i++) {
    s += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= .5;
  }
  return s;
}`;

/** Har ochilganda bir xil joylashuv beradigan tasodifiy sonlar. */
export function seededRandom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

export function setProjection(
  camera: THREE.PerspectiveCamera,
  fov: number,
  { width, height }: Frame
) {
  camera.fov = fov;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

/** Miltillaydigan yulduzlar. `minY`: ufqdan pastga chizmaslik uchun. */
export function createStars(options: {
  count: number;
  radius: number;
  size: number;
  seed: number;
  minY?: number;
}) {
  const { count, radius, size, seed, minY = -1 } = options;
  const random = seededRandom(seed);
  const positions: number[] = [];
  const looks: number[] = [];
  const point = new THREE.Vector3();
  while (positions.length < count * 3) {
    point.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    const length = point.length();
    if (length > 1 || length < 0.1) continue;
    point.normalize();
    if (point.y < minY) continue;
    point.multiplyScalar(radius);
    positions.push(point.x, point.y, point.z);
    looks.push(random() ** 5, random() * Math.PI * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute("look", new THREE.Float32BufferAttribute(looks, 2));
  const uniforms = { time: { value: 0 }, size: { value: size } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 look;
      uniform float time, size;
      varying float alpha;
      void main() {
        alpha = (.25 + .75 * look.x) * (.7 + .3 * sin(time * 1.4 + look.y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = size * (.6 + 1.6 * look.x);
      }`,
    fragmentShader: /* glsl */ `
      varying float alpha;
      void main() {
        float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(vec3(1.), alpha * smoothstep(.5, .1, d));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  return {
    points,
    update(time: number, spin: number) {
      uniforms.time.value = time;
      points.rotation.y = time * spin;
    },
  };
}

/** Kursor holatini yumshoq kuzatadi: -0.5 dan 0.5 gacha. */
export function trackPointer(canvas: HTMLCanvasElement) {
  const target = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  const onMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    target.x =
      (event.clientX - box.left - box.width / 2) / window.innerWidth;
    target.y =
      (event.clientY - box.top - box.height / 2) / window.innerHeight;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  return {
    smooth,
    update(delta: number) {
      const k = Math.min(1, delta * 3.5);
      smooth.x += (target.x - smooth.x) * k;
      smooth.y += (target.y - smooth.y) * k;
    },
    dispose: () => window.removeEventListener("pointermove", onMove),
  };
}
