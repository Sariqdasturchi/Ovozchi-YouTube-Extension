import * as THREE from "three";
import {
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

/** Laym fonda turadi. */
const DISC_COLOR = new THREE.Color("#0a0a0b");
const AXIS_COLOR = new THREE.Color("#9fc524").lerp(DISC_COLOR, 0.5);

/** Tabiiy ovoz yozuvidagi balandliklar (0-100). */
const PEAKS = [42, 86, 67, 52, 59, 28, 57, 43, 32, 55, 38, 51, 45, 46, 66, 29, 33, 52, 42, 52, 45, 40, 11, 44, 44, 31, 47, 15, 36, 22, 7, 6, 52, 100, 49, 50, 69, 75, 32, 57, 82, 63, 36, 44, 41, 59, 35, 44, 43, 33, 57, 37, 47, 32, 39, 23, 19, 6, 6, 26, 71, 71, 37, 38, 40, 65, 38, 26, 86, 38, 65, 48, 23, 56, 54, 31, 45, 15, 61, 32, 30, 19, 14, 6];

function discRadius(peak: number, index: number) {
  const taper = Math.min(1, (index + 1.2) / 3.2, (DISCS - index + 0.2) / 3.2);
  return 0.085 + 0.86 * Math.pow(Math.max(peak - 6, 0) / 94, 0.8) * taper;
}

function createDisc(radius: number) {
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
      color: DISC_COLOR,
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.1,
    })
  );
}

function createVoiceObject() {
  const group = new THREE.Group();
  const discs: THREE.Mesh[] = [];
  for (let i = 0; i < DISCS; i++) {
    const from = Math.floor((i * PEAKS.length) / DISCS);
    const to = Math.floor(((i + 1) * PEAKS.length) / DISCS);
    const disc = createDisc(discRadius(Math.max(...PEAKS.slice(from, to)), i));
    disc.position.y = (i - (DISCS - 1) / 2) * SPACING;
    group.add(disc);
    discs.push(disc);
  }
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, DISCS * SPACING - 0.2, 24),
    new THREE.MeshPhysicalMaterial({ roughness: 0.3, color: AXIS_COLOR })
  );
  group.add(axis);
  group.rotation.z = -Math.PI / 2;
  return { group, discs };
}

/** Premium kartasidagi bezak: qiyalab turgan ovoz shakli. */
export function createVoice({ canvas, environment }: SceneContext): SceneHandle {
  const scene = new THREE.Scene();
  scene.environment = environment;
  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 100);
  camera.position.z = CAMERA_DISTANCE;
  const light = new THREE.DirectionalLight(0xffffff, 1.6);
  light.position.set(-3, 5, 5);
  const root = new THREE.Group();
  const { group, discs } = createVoiceObject();
  root.add(group);
  scene.add(light, root);
  const pointer = trackPointer(canvas);

  return {
    scene,
    camera,
    update(frame) {
      const { time, delta } = frame;
      pointer.update(delta);
      discs.forEach((disc, i) => {
        const scale = 1 + 0.035 * Math.sin(time * 1.7 - i * 0.42);
        disc.scale.set(scale, 1, scale);
      });

      const { x, y } = pointer.smooth;
      root.rotation.set(
        0.1 + Math.sin(time * 0.5) * 0.07 + y * 0.7,
        -0.42 + Math.sin(time * 0.37) * 0.13 + x * 0.9,
        -0.66 + Math.sin(time * 0.3) * 0.04,
        "ZYX"
      );

      const span = Math.max((5 * frame.height) / frame.width, 4.9);
      const fov = 2 * Math.atan(span / 2 / CAMERA_DISTANCE);
      setProjection(camera, THREE.MathUtils.radToDeg(fov), frame);
    },
    dispose: pointer.dispose,
  };
}
