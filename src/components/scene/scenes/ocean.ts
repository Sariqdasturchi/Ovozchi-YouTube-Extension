import * as THREE from "three";
import {
  INK,
  LIME,
  LITE,
  NOISE,
  OUTPUT,
  setProjection,
  type SceneHandle,
} from "../shared";

/** To'lqin balandligi (x) va qiyaligi (yz). */
const WAVES = /* glsl */ `
uniform float time;
vec3 waves(vec2 p) {
  float height = 0., amplitude = .62, frequency = .105;
  vec2 slope = vec2(0.), q = p;
  for (int i = 0; i < 9; i++) {
    float angle = float(i) * 2.399 + .7;
    vec2 dir = normalize(vec2(sin(angle) * .85, 1. + .35 * cos(angle)));
    float phase = dot(dir, q) * frequency
      + time * .95 * sqrt(frequency * 9.8) * .32 + float(i) * 1.7;
    float crest = exp(sin(phase) - 1.);
    height += amplitude * (crest * 1.6 - .6);
    vec2 k = amplitude * 1.6 * crest * cos(phase) * frequency * dir;
    slope += k;
    q -= k * .11 / frequency;
    amplitude *= .62;
    frequency *= 1.72;
  }
  return vec3(height, slope);
}`;

const SUN = "normalize(vec3(.045, .062, -1.))";

/** Kameraga yaqin joyda zich, ufqqa qarab siyraklashadigan suv yuzasi. */
function createSurface() {
  const geometry = new THREE.PlaneGeometry(
    1,
    1,
    ...(LITE ? ([90, 130] as const) : ([220, 260] as const))
  );
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const depth = 1.2 + Math.pow(position.getY(i) + 0.5, 3.2) * 420;
    position.setXYZ(i, position.getX(i) * (10 + depth * 2.6), 0, -depth);
  }
  return geometry;
}

export function createOcean(): SceneHandle {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900);
  camera.rotation.x = -0.1;
  const uniforms = {
    time: { value: 0 },
    lime: { value: LIME },
    ink: { value: INK },
  };

  const water = new THREE.Mesh(
    createSurface(),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `${WAVES}
        varying vec3 world;
        void main() {
          world = position;
          world.y += waves(position.xz).x * exp(-length(position.xz) / 170.);
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: /* glsl */ `${WAVES}${NOISE}
        uniform vec3 lime, ink;
        varying vec3 world;
        void main() {
          float far = length(world.xz);
          vec3 wave = waves(world.xz);
          vec2 e = vec2(.06, 0.);
          vec2 r = world.xz * 1.7 + vec2(time * .35, time * .5);
          float n = fbm(r);
          vec2 ripple = vec2(fbm(r + e.xy) - n, fbm(r + e.yx) - n) / e.x;
          vec2 slope = wave.yz + ripple * .20 * exp(-far / 60.);
          vec3 N = normalize(vec3(-slope.x, 1., -slope.y));
          vec3 E = normalize(cameraPosition - world);
          float fresnel = .03 + .97 * pow(1. - max(dot(N, E), 0.), 5.);
          vec3 L = reflect(-E, N);
          L.y = abs(L.y);
          float sky = mix(.12, .018, smoothstep(0., .55, L.y));
          float glint = max(dot(L, ${SUN}), 0.);

          vec3 color = ink * .55 + vec3(.012) + vec3(sky) * fresnel * 1.5;
          color += vec3(.8) * pow(glint, 38.) * fresnel * .55;
          color += lime * (pow(glint, 420.) * 5.2 + pow(glint, 90.) * .44) * fresnel;
          color += vec3(.035) * smoothstep(.35, 1.1, wave.x) * exp(-far / 40.);
          color = mix(color, vec3(.048), smoothstep(60., 330., far) * .75);
          gl_FragColor = vec4(color, 1.);${OUTPUT}
        }`,
    })
  );
  water.frustumCulled = false;

  const inverseView = { value: new THREE.Matrix4() };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { ...uniforms, inverseView },
      vertexShader: /* glsl */ `
        uniform mat4 inverseView;
        varying vec3 ray;
        void main() {
          vec4 p = inverseView * vec4(position.xy, 1., 1.);
          ray = p.xyz / p.w - cameraPosition;
          gl_Position = vec4(position.xy, 1., 1.);
        }`,
      fragmentShader: /* glsl */ `${NOISE}
        uniform vec3 lime;
        uniform float time;
        varying vec3 ray;
        void main() {
          vec3 D = normalize(ray);
          float angle = acos(clamp(dot(D, ${SUN}), -1., 1.));
          float gray = mix(.050, .007, smoothstep(0., .36, D.y));
          gray += .060 * exp(-angle * 7.);
          float cloud = fbm(vec2(D.x * 2.4 + time * .012, D.y * 13.));
          gray += .022 * smoothstep(.45, .9, cloud) * smoothstep(0., .12, D.y);
          vec3 color = vec3(gray) + lime * .12 * exp(-angle * 22.);
          color = mix(color, lime, smoothstep(.0262, .0248, angle));
          gl_FragColor = vec4(color, 1.);${OUTPUT}
        }`,
    })
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky, water);

  return {
    scene,
    camera,
    update(frame) {
      const { time, width, height } = frame;
      uniforms.time.value = time;
      camera.position.y = 3.1 + Math.sin(time * 0.5) * 0.18;
      camera.rotation.z = Math.sin(time * 0.33) * 0.012;
      setProjection(camera, width > height ? 40 : 52, frame);
      camera.updateMatrixWorld();
      inverseView.value
        .copy(camera.matrixWorld)
        .multiply(camera.projectionMatrixInverse);
    },
  };
}
