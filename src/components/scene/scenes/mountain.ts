import * as THREE from "three";
import {
  INK,
  LITE,
  NOISE,
  OUTPUT,
  createStars,
  setProjection,
  type SceneHandle,
} from "../shared";

/** Matterhorn relyefi: 360x360 nuqta, 16 bitli balandlik (1500-4500 m). */
const GRID = 360;
/** Telefonda har ikkinchi nuqta olinadi. */
const STEP = LITE ? 2 : 1;
const CELL_KM = 26.56 / 1000;
const PEAK = { column: 165, row: 215, km: 4.354 };
const CAMERA_DISTANCE = 8.4;

async function loadTerrain() {
  const response = await fetch("/scenes/mountain.bin");
  if (!response.ok) throw new Error(`mountain.bin: ${response.status}`);
  const heights = new Uint16Array(await response.arrayBuffer());
  const size = GRID / STEP;
  const geometry = new THREE.PlaneGeometry(1, 1, size - 1, size - 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / size) * STEP;
    const column = (i % size) * STEP;
    position.setXYZ(
      i,
      (column - PEAK.column) * CELL_KM,
      (heights[row * GRID + column] / 65535) * 3 + 1.5 - PEAK.km,
      (row - PEAK.row) * CELL_KM
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

export async function createMountain(): Promise<SceneHandle> {
  const terrain = await loadTerrain();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
  const uniforms = {
    sun: { value: new THREE.Vector3(1, 1, 1) },
    time: { value: 0 },
    ink: { value: INK },
  };

  scene.add(
    new THREE.Mesh(
      terrain,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
          varying vec3 vNormal2, world;
          varying float depth;
          void main() {
            vNormal2 = normal;
            world = position;
            vec4 p = modelViewMatrix * vec4(position, 1.);
            depth = -p.z;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: /* glsl */ `${NOISE}
          uniform vec3 sun, ink;
          uniform float time;
          varying vec3 vNormal2, world;
          varying float depth;
          void main() {
            // Relyefdan mayda qor va qoya detallari
            vec2 r = world.xz * 9., e = vec2(.05, 0.);
            vec2 v = vec2(world.x + world.z * .6, world.y * 2.2) * 7.;
            float a = fbm(r), b = fbm(v);
            vec2 grain = vec2(fbm(r + e.xy) - a, fbm(r + e.yx) - a) / e.x;
            float crack = (fbm(v + e.xy) - b) / e.x;
            vec3 base = normalize(vNormal2);
            float snow = smoothstep(.50, .62,
              base.y + (a - .5) * .55 + (b - .5) * .35);
            vec3 N = normalize(base
              + vec3(-grain.x, 0., -grain.y) * mix(.42, .10, snow)
              + vec3(crack, 0., -crack) * .22 * (1. - snow));

            float lit = max(dot(N, sun), 0.);
            float albedo = mix(.10 + .18 * b, .92, snow);
            float k = albedo * (lit * 1.15 + .055 + .05 * N.y);
            float haze = 1. - exp(-depth / 26.);
            float valley = smoothstep(-1., -2.5, world.y);
            float mist = valley
              * (.55 + .6 * fbm(world.xz * 1.3 + vec2(time * .05, time * .02)));
            k = mix(k, .055, clamp(haze * .55 + mist * .8, 0., .94));
            gl_FragColor = vec4(ink * .6 + vec3(k), 1.);${OUTPUT}
          }`,
      })
    )
  );

  const stars = createStars({
    count: 900,
    radius: 40,
    size: 3,
    seed: 5,
    minY: 0.02,
  });
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 dir;
        void main() {
          dir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 dir;
        void main() {
          float up = smoothstep(-.02, .26, normalize(dir).y);
          gl_FragColor = vec4(mix(vec3(.060), vec3(.0095), up), 1.);${OUTPUT}
        }`,
    })
  );
  sky.renderOrder = -2;
  scene.add(sky, stars.points);

  return {
    scene,
    camera,
    update(frame) {
      const { time, width, height } = frame;
      uniforms.time.value = time;
      // Quyosh sekin siljiydi, soyalar yonbag'ir bo'ylab yuradi.
      const sun = 2.6 + Math.sin(time * 0.13) * 0.85;
      uniforms.sun.value
        .set(
          Math.cos(sun),
          0.3 + 0.1 * Math.sin(time * 0.13),
          Math.sin(sun) * 0.9 - 0.25
        )
        .normalize();
      stars.update(time, 0.006);

      const angle = -0.98 + Math.sin(time * 0.1) * 0.16;
      camera.position.set(
        Math.cos(angle) * CAMERA_DISTANCE,
        -0.75,
        Math.sin(angle) * CAMERA_DISTANCE
      );
      camera.lookAt(0, -0.55, 0);
      setProjection(camera, width > height ? 26 : 30, frame);
    },
  };
}
