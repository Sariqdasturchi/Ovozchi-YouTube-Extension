import * as THREE from "three";
import { VOICE_SAMPLES } from "@/components/landing/voice-samples";
import {
  LIME,
  LITE,
  setProjection,
  trackPointer,
  type SceneContext,
  type SceneHandle,
} from "../shared";

/** Yozuvning haqiqiy balandliklaridan yasalgan, o'qi atrofida turgan disklar. */
const DISCS = 30;
const SPACING = 0.185;
const HALF_THICKNESS = 0.056;
const CAMERA_DISTANCE = 20;

const color = (hex: string) => new THREE.Color(hex);

/** Sardor laym, Madina oq, Tabiiy qora (laym fonda turadi). */
const LOOKS = [
  { played: LIME, rest: color("#33401a"), glow: 0.16, roughness: 0.24, env: 0.62 },
  { played: color("#f4f4f4"), rest: color("#3a3a3e"), glow: 0.05, roughness: 0.24, env: 0.62 },
  { played: color("#0a0a0b"), rest: color("#9fc524"), glow: 0, roughness: 0.16, env: 1.1 },
];

interface Disc {
  mesh: THREE.Mesh<THREE.LatheGeometry, THREE.MeshPhysicalMaterial>;
  loudness: number;
}

function discRadius(peak: number, index: number) {
  const taper = Math.min(1, (index + 1.2) / 3.2, (DISCS - index + 0.2) / 3.2);
  return 0.085 + 0.86 * Math.pow(Math.max(peak - 6, 0) / 94, 0.8) * taper;
}

function createDisc(radius: number, look: (typeof LOOKS)[number]) {
  const edge = Math.min(HALF_THICKNESS, radius);
  const profile = [new THREE.Vector2(0.0001, -HALF_THICKNESS)];
  for (let i = 0; i <= 14; i++) {
    const angle = -Math.PI / 2 + (Math.PI * i) / 14;
    profile.push(
      new THREE.Vector2(
        radius - edge + edge * Math.cos(angle),
        HALF_THICKNESS * Math.sin(angle)
      )
    );
  }
  profile.push(new THREE.Vector2(0.0001, HALF_THICKNESS));
  return new THREE.Mesh(
    new THREE.LatheGeometry(profile, LITE ? 40 : 72),
    new THREE.MeshPhysicalMaterial({
      roughness: look.roughness,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: look.env,
    })
  );
}

function createVoiceObject(peaks: number[], look: (typeof LOOKS)[number]) {
  const group = new THREE.Group();
  const discs: Disc[] = [];
  for (let i = 0; i < DISCS; i++) {
    const from = Math.floor((i * peaks.length) / DISCS);
    const to = Math.floor(((i + 1) * peaks.length) / DISCS);
    const peak = Math.max(...peaks.slice(from, to));
    const mesh = createDisc(discRadius(peak, i), look);
    mesh.position.y = (i - (DISCS - 1) / 2) * SPACING;
    group.add(mesh);
    discs.push({ mesh, loudness: peak / 100 });
  }
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, DISCS * SPACING - 0.2, 24),
    new THREE.MeshPhysicalMaterial({
      roughness: 0.3,
      color: look.rest.clone().lerp(look.played, 0.5),
    })
  );
  group.add(axis);
  group.rotation.z = -Math.PI / 2;
  return { group, discs };
}

/** `voice` berilmasa bezak: Tabiiy ovoz shakli qiyalab, to'liq turadi. */
export function createVoice({
  canvas,
  environment,
  voice,
}: SceneContext): SceneHandle {
  const scene = new THREE.Scene();
  scene.environment = environment;
  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 100);
  camera.position.z = CAMERA_DISTANCE;
  const light = new THREE.DirectionalLight(0xffffff, 1.6);
  light.position.set(-3, 5, 5);
  const root = new THREE.Group();
  scene.add(light, root);

  const objects = VOICE_SAMPLES.map((sample, i) => {
    const object = createVoiceObject(sample.peaks, LOOKS[i]);
    root.add(object.group);
    return object;
  });
  const pointer = trackPointer(canvas);

  let current = voice?.current.voice ?? 2;
  let progress = voice?.current.progress ?? 1;
  let appear = 1;

  return {
    scene,
    camera,
    update(frame) {
      const { time, delta } = frame;
      const state = voice?.current ?? { voice: 2, progress: 1, playing: false };
      if (state.voice !== current) {
        current = state.voice;
        progress = 0;
        appear = 0;
      }
      progress =
        state.progress < progress - 0.05
          ? state.progress
          : progress + (state.progress - progress) * Math.min(1, delta * 9);
      appear = Math.min(1, appear + delta * 1.8);
      const eased = 1 - Math.pow(1 - appear, 3);
      pointer.update(delta);

      const look = LOOKS[current];
      objects.forEach((object, index) => {
        object.group.visible = index === current;
      });
      objects[current].discs.forEach(({ mesh, loudness }, i) => {
        const at = (i + 0.5) / DISCS;
        // Hozir eshitilayotgan joy uradi, qolgani sekin nafas oladi.
        const near = state.playing
          ? Math.exp(-Math.pow((at - progress) * 9, 2))
          : 0;
        const idle = 0.035 * Math.sin(time * 1.7 - i * 0.42);
        const beat =
          near * (0.22 + 0.16 * Math.sin(time * 17 + i)) * (0.5 + loudness);
        const grow = THREE.MathUtils.clamp(eased * 2.2 - at * 1.2, 0.02, 1);
        const scale = (1 + idle + beat) * grow;
        mesh.scale.set(scale, 1, scale);

        const played = THREE.MathUtils.smoothstep(progress - at, -0.018, 0.018);
        mesh.material.color.lerpColors(look.rest, look.played, played);
        mesh.material.emissive
          .copy(look.played)
          .multiplyScalar(look.glow * (played + near * 1.6));
      });

      const { x, y } = pointer.smooth;
      root.rotation.set(
        0.1 + Math.sin(time * 0.5) * 0.07 + y * 0.7,
        -0.42 + Math.sin(time * 0.37) * 0.13 + x * 0.9,
        voice
          ? Math.sin(time * 0.43) * 0.012
          : -0.66 + Math.sin(time * 0.3) * 0.04,
        "ZYX"
      );

      const aspect = frame.width / frame.height;
      const span = voice
        ? Math.max(5.75 / aspect, 2.35)
        : Math.max(5 / aspect, 4.9);
      const fov = 2 * Math.atan(span / 2 / CAMERA_DISTANCE);
      setProjection(camera, THREE.MathUtils.radToDeg(fov), frame);
    },
    dispose: pointer.dispose,
  };
}
