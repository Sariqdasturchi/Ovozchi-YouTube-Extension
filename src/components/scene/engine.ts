import * as THREE from "three";
import { createBall } from "./scenes/ball";
import { createGlobe } from "./scenes/globe";
import { createLanterns } from "./scenes/lanterns";
import { createMountain } from "./scenes/mountain";
import { createOcean } from "./scenes/ocean";
import { createVoice } from "./scenes/voice";
import type {
  SceneFactory,
  SceneHandle,
  SceneName,
  VoiceState,
} from "./shared";

/**
 * Sahifadagi barcha 3D sahnalar bitta WebGL renderer bilan chiziladi va
 * har birining oddiy 2D canvas'iga ko'chiriladi: brauzer WebGL
 * kontekstlari sonini cheklaydi. Faqat ekranda turgan sahnalar yangilanadi.
 */

const FACTORIES: Record<SceneName, SceneFactory> = {
  globe: createGlobe,
  voice: createVoice,
  ocean: createOcean,
  lanterns: createLanterns,
  mountain: createMountain,
  ball: createBall,
};

const MAX_PIXEL_WIDTH = 1900;
const MIN_QUALITY = 0.45;
const SLOW_FRAME_MS = 30;

interface Item {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  handle: SceneHandle;
  visible: boolean;
  onFirstFrame?: () => void;
}

const items = new Set<Item>();
let renderer: THREE.WebGLRenderer | null = null;
let environment: THREE.Texture | null = null;
let frameId = 0;
let lastFrame = 0;
let clock = 0;
let quality = 1;
let slowFrames = 0;
let bufferWidth = 0;
let bufferHeight = 0;

function createEnvironment(target: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  scene.background = new THREE.Color(0.05, 0.05, 0.05);
  const lights: [number, number, number, number, number, number][] = [
    // x, y, z, eni, bo'yi, yorqinligi
    [-5, 5, 4, 5, 3, 9],
    [6, 3, 2, 2, 5, 7],
    [0, 7, -3, 8, 1.4, 6],
    [-2, -6, 3, 6, 1, 1.6],
    [0, 0, 9, 9, 1, 0.8],
  ];
  for (const [x, y, z, width, height, power] of lights) {
    const panel = new THREE.Mesh(
      box,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(power, power, power),
      })
    );
    panel.position.set(x, y, z);
    panel.scale.set(width, height, 0.1);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  }
  const generator = new THREE.PMREMGenerator(target);
  const { texture } = generator.fromScene(scene, 0.02);
  generator.dispose();
  disposeScene(scene);
  return texture;
}

function setup() {
  if (renderer && environment) return { renderer, environment };
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0, 0);
  renderer.setScissorTest(true);
  environment = createEnvironment(renderer);
  return { renderer, environment };
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
      object.geometry.dispose();
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) material.dispose();
    }
    if (object instanceof THREE.InstancedMesh) object.dispose();
  });
}

function draw(item: Item, delta: number) {
  if (!renderer) return;
  const width = item.canvas.clientWidth;
  const height = item.canvas.clientHeight;
  if (!width || !height) return;

  const ratio =
    Math.min(window.devicePixelRatio || 1, 2, MAX_PIXEL_WIDTH / width) *
    quality;
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (item.canvas.width !== w || item.canvas.height !== h) {
    item.canvas.width = w;
    item.canvas.height = h;
  }
  // Umumiy bufer faqat kattalashadi, sahna uning chap pastki burchagida.
  if (w > bufferWidth || h > bufferHeight) {
    bufferWidth = Math.max(w, bufferWidth);
    bufferHeight = Math.max(h, bufferHeight);
    renderer.setSize(bufferWidth, bufferHeight, false);
  }

  item.handle.update({ time: clock, delta, width, height });
  renderer.setViewport(0, 0, w, h);
  renderer.setScissor(0, 0, w, h);
  renderer.render(item.handle.scene, item.handle.camera);
  item.context.clearRect(0, 0, w, h);
  item.context.drawImage(
    renderer.domElement,
    0,
    bufferHeight - h,
    w,
    h,
    0,
    0,
    w,
    h
  );
  item.onFirstFrame?.();
  item.onFirstFrame = undefined;
}

/** Qurilma ulgurmasa aniqlikni pasaytiradi: ravonlik muhimroq. */
function adaptQuality(elapsed: number) {
  if (elapsed > SLOW_FRAME_MS && elapsed < 400) {
    slowFrames += 1;
    if (slowFrames > 40 && quality > MIN_QUALITY) {
      quality *= 0.8;
      slowFrames = 0;
    }
  } else {
    slowFrames = Math.max(0, slowFrames - 1);
  }
}

function loop(now: number) {
  const elapsed = lastFrame ? now - lastFrame : 0;
  const delta = Math.min(0.05, elapsed / 1000);
  lastFrame = now;
  clock += delta;
  adaptQuality(elapsed);

  let active = false;
  for (const item of items) {
    if (!item.visible) continue;
    active = true;
    draw(item, delta);
  }
  frameId = active ? requestAnimationFrame(loop) : 0;
}

function wake() {
  if (frameId) return;
  lastFrame = 0;
  frameId = requestAnimationFrame(loop);
}

/** Sahnani canvas'da ishga tushiradi va to'xtatish funksiyasini qaytaradi. */
export async function mountScene(
  canvas: HTMLCanvasElement,
  name: SceneName,
  options: {
    voice?: { current: VoiceState };
    onFirstFrame?: () => void;
    signal: AbortSignal;
  }
): Promise<void> {
  const context = canvas.getContext("2d");
  if (!context) return;
  const shared = setup();
  const handle = await FACTORIES[name]({
    canvas,
    environment: shared.environment,
    voice: options.voice,
  });

  const dispose = () => {
    handle.dispose?.();
    disposeScene(handle.scene);
  };
  if (options.signal.aborted) {
    dispose();
    return;
  }

  const item: Item = {
    canvas,
    context,
    handle,
    visible: false,
    onFirstFrame: options.onFirstFrame,
  };
  items.add(item);
  const observer = new IntersectionObserver(
    ([entry]) => {
      item.visible = entry.isIntersecting;
      if (item.visible) wake();
    },
    { rootMargin: "80px" }
  );
  observer.observe(canvas);
  options.signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      items.delete(item);
      dispose();
    },
    { once: true }
  );
}
