import * as THREE from "three";
import { createBall } from "./scenes/ball";
import { createGlobe } from "./scenes/globe";
import { createLanterns } from "./scenes/lanterns";
import { createMountain } from "./scenes/mountain";
import { createOcean } from "./scenes/ocean";
import { createVoice } from "./scenes/voice";
import {
  LITE,
  type SceneFactory,
  type SceneHandle,
  type SceneName,
  type VoiceState,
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
const MAX_PIXEL_RATIO = LITE ? 1.5 : 2;
const MIN_QUALITY = 0.5;
/** Kadrlar orasi: telefonda 30, kompyuterda ko'pi bilan 60 kadr/s. */
const FRAME_MS = LITE ? 1000 / 30 : 1000 / 60;
/** 25 (telefonda 19) kadr/s dan past: sekin. Tejamkor rejimdagi 30 emas. */
const SLOW_FRAME_MS = LITE ? 53 : 40;
/** Shuncha sekin kadrdan keyin aniqlik pasayadi yoki 3D o'chadi. */
const SLOW_LIMIT = LITE ? 20 : 40;

interface Item {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  handle: SceneHandle;
  visible: boolean;
  onFirstFrame?: () => void;
  onGiveUp?: () => void;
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
let stopped = false;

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
  // Telefon xotira yetmaganda yoki fonga o'tganda WebGL'ni uzib qo'yadi:
  // bo'sh joy emas, tayyor rasm ko'rinsin.
  renderer.domElement.addEventListener("webglcontextlost", giveUp);
  // Boshqa varaqda o'tgan vaqt sekin kadr deb hisoblanmasin.
  document.addEventListener("visibilitychange", () => {
    lastFrame = 0;
  });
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
    Math.min(
      window.devicePixelRatio || 1,
      MAX_PIXEL_RATIO,
      MAX_PIXEL_WIDTH / width
    ) * quality;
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

/**
 * Qurilma ulgurmasa avval aniqlikni pasaytiradi. Eng past aniqlikda ham
 * ulgurmasa 3D'ni butunlay o'chiradi: silliq sahifa animatsiyadan muhim.
 */
function adaptQuality(elapsed: number) {
  if (elapsed <= SLOW_FRAME_MS) {
    slowFrames = Math.max(0, slowFrames - 1);
    return;
  }
  // Juda sekin kadr bir nechta sekin kadrga teng.
  slowFrames += Math.min(8, elapsed / SLOW_FRAME_MS);
  if (slowFrames < SLOW_LIMIT) return;
  slowFrames = 0;
  if (quality > MIN_QUALITY) quality = Math.max(MIN_QUALITY, quality * 0.7);
  else giveUp();
}

function giveUp() {
  stopped = true;
  for (const item of [...items]) item.onGiveUp?.();
}

function loop(now: number) {
  frameId = requestAnimationFrame(loop);
  const elapsed = lastFrame ? now - lastFrame : FRAME_MS;
  // 2 ms zaxira: ekran chastotasi sal farq qilsa kadr tashlab ketilmasin.
  if (elapsed < FRAME_MS - 2) return;
  lastFrame = now;
  const delta = Math.min(0.05, elapsed / 1000);
  clock += delta;

  let active = false;
  for (const item of items) {
    if (!item.visible) continue;
    active = true;
    draw(item, delta);
  }
  if (active) {
    adaptQuality(elapsed);
  } else {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }
}

function wake() {
  if (frameId) return;
  lastFrame = 0;
  slowFrames = 0;
  frameId = requestAnimationFrame(loop);
}

/** Sahnani canvas'da ishga tushiradi va to'xtatish funksiyasini qaytaradi. */
export async function mountScene(
  canvas: HTMLCanvasElement,
  name: SceneName,
  options: {
    voice?: { current: VoiceState };
    onFirstFrame?: () => void;
    /** Qurilma sekin: sahna o'rniga rasm qaytarilsin. */
    onGiveUp?: () => void;
    signal: AbortSignal;
  }
): Promise<void> {
  const context = canvas.getContext("2d");
  if (!context || stopped) return;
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
  // Shaderlar fonda yig'iladi, sahifa qotib qolmaydi.
  await shared.renderer.compileAsync(handle.scene, handle.camera);
  if (options.signal.aborted || stopped) {
    dispose();
    return;
  }

  const item: Item = {
    canvas,
    context,
    handle,
    visible: false,
    onFirstFrame: options.onFirstFrame,
    onGiveUp: options.onGiveUp,
  };
  items.add(item);
  const observer = new IntersectionObserver(
    ([entry]) => {
      item.visible = entry.isIntersecting;
      if (item.visible) wake();
    },
    { rootMargin: LITE ? "0px" : "80px" }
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
