import * as THREE from "three";
import {
  INK,
  LIME,
  OUTPUT,
  createStars,
  type SceneContext,
  type SceneHandle,
} from "../shared";

const DISTANCE = 4.2;
const SPIN_SPEED = 0.045;
/** Boshida Markaziy Osiyo kameraga qaraydi (69° sharqiy uzunlik). */
const START_ROTATION = -((69 + 90) * Math.PI) / 180 + 0.12;

/** Bir kanalli (oq-qora) xarita: xotirada RGBA'dan to'rt barobar kichik. */
async function loadMap(file: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(`/scenes/${file}`);
  texture.format = THREE.RedFormat;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

const VERTEX = /* glsl */ `
varying vec2 vUv2;
varying vec3 vNormal2, vView;
void main() {
  vUv2 = uv;
  vNormal2 = normalize(normalMatrix * normal);
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vView = p.xyz;
  gl_Position = projectionMatrix * p;
}`;

export async function createGlobe({
  canvas,
}: SceneContext): Promise<SceneHandle> {
  const small = window.innerWidth < 768;
  const maps = await Promise.all([
    loadMap(small ? "earth-day-2048.webp" : "earth-day-4096.webp"),
    loadMap("earth-lights.webp"),
    loadMap("earth-clouds.webp"),
  ]);
  const [land, cityLights, clouds] = maps;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.z = DISTANCE;
  const sun = { value: new THREE.Vector3(-0.56, 0.42, -0.7).normalize() };

  const uniforms = {
    land: { value: land },
    cityLights: { value: cityLights },
    clouds: { value: clouds },
    sun,
    lime: { value: LIME },
    ink: { value: INK },
    cloudShift: { value: 0 },
  };
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(1, 160, 100),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D land, cityLights, clouds;
        uniform vec3 sun, lime, ink;
        uniform float cloudShift;
        varying vec2 vUv2;
        varying vec3 vNormal2, vView;
        void main() {
          float surface = texture2D(land, vUv2).r;
          float city = texture2D(cityLights, vUv2).r;
          float cloudMap = texture2D(clouds, vec2(vUv2.x + cloudShift, vUv2.y)).r;
          float cloud = smoothstep(.22, .85, cloudMap);
          vec3 N = normalize(vNormal2), E = normalize(-vView);
          float d = dot(N, sun);
          float day = smoothstep(-.10, .42, d);
          float fresnel = pow(1. - max(dot(N, E), 0.), 2.6);

          float albedo = surface * surface * 1.5 + .05;
          vec3 color = vec3(mix(albedo, 1., cloud * .85)) * day * 1.35;
          color += ink + vec3(.010 + surface * .040 + cloud * .016) * (1. - day);
          float lights = pow(city, 1.25) * (1. - smoothstep(-.12, .10, d));
          color += lime * lights * (1. - cloud * .45) * 2.3;
          float rim = smoothstep(-.35, .5, d + fresnel * .35);
          color += vec3(fresnel * rim * .95);
          gl_FragColor = vec4(color, 1.);${OUTPUT}
        }`,
    })
  );
  globe.rotation.order = "XYZ";
  scene.add(globe);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.055, 128, 80),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { sun },
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform vec3 sun;
        varying vec3 vNormal2, vView;
        void main() {
          vec3 N = normalize(vNormal2);
          float edge = max(0., -dot(N, normalize(-vView)));
          float glow = pow(smoothstep(0., .34, edge), 2.4);
          float lit = smoothstep(-.35, .55, dot(N, sun));
          gl_FragColor = vec4(vec3(1.), glow * lit * .75);${OUTPUT}
        }`,
    })
  );
  scene.add(atmosphere);

  const stars = createStars({ count: 700, radius: 40, size: 2.6, seed: 7 });
  scene.add(stars.points);

  let rotationY = START_ROTATION;
  let rotationX = 0.3;
  let inertia = 0;
  let last: { x: number; y: number } | null = null;

  const listeners = new AbortController();
  const { signal } = listeners;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      last = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    },
    { signal }
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (!last) return;
      const scale = 1 / (canvas.clientWidth * 0.5);
      inertia = (event.clientX - last.x) * scale;
      rotationY += inertia;
      rotationX = THREE.MathUtils.clamp(
        rotationX + (event.clientY - last.y) * scale,
        -0.5,
        0.95
      );
      last = { x: event.clientX, y: event.clientY };
    },
    { signal }
  );
  const release = () => {
    last = null;
  };
  canvas.addEventListener("pointerup", release, { signal });
  canvas.addEventListener("pointercancel", release, { signal });

  return {
    scene,
    camera,
    update({ time, delta, width, height }) {
      if (!last) {
        inertia *= Math.exp(-delta * 2.5);
        rotationY += inertia + delta * SPIN_SPEED;
      }
      globe.rotation.set(rotationX, rotationY, 0);
      uniforms.cloudShift.value = time * 0.0011;
      stars.update(time, 0.004);

      // Yer sahifa pastidan ko'tarilib turadi: radius, markaz va tepa nuqta
      // ekran o'lchamidan olinadi, kamera proyeksiyasi shunga suriladi.
      const wide = width > height;
      const radius = width * (wide ? 0.5 : 0.8);
      const centerX = width * (wide ? 0.57 : 0.58);
      const top = height * (wide ? 0.455 : 0.7);
      const focal = radius / Math.tan(Math.asin(1 / DISTANCE));
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / focal));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const projection = camera.projectionMatrix.elements;
      projection[8] = 1 - (2 * centerX) / width;
      projection[9] = (2 * (top + radius)) / height - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    },
    dispose() {
      listeners.abort();
      for (const map of maps) map.dispose();
    },
  };
}
