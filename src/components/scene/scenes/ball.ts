import * as THREE from "three";
import {
  INK,
  LIME,
  LITE,
  NOISE,
  OUTPUT,
  seededRandom,
  setProjection,
  type SceneHandle,
} from "../shared";

const BLADES = LITE ? 16000 : 46000;
const RADIUS = 0.11;
/** Yuz tekisliklarining markazdan uzaqligi: choklar shu nisbatdan chiqadi. */
const PENTAGON = "0.9393";
const HEXAGON = "0.9149";

/** To'p yuzidagi 12 ta besh va 20 ta olti burchak markazlari. */
function createFaces() {
  const golden = (1 + Math.sqrt(5)) / 2;
  const pentagons: THREE.Vector3[] = [];
  for (const a of [-1, 1]) {
    for (const b of [-golden, golden]) {
      pentagons.push(
        new THREE.Vector3(0, a, b).normalize(),
        new THREE.Vector3(a, b, 0).normalize(),
        new THREE.Vector3(b, 0, a).normalize()
      );
    }
  }
  const near = (a: THREE.Vector3, b: THREE.Vector3) => a.dot(b) > 0.4;
  const hexagons: THREE.Vector3[] = [];
  pentagons.forEach((a, i) => {
    pentagons.slice(i + 1).forEach((b, j) => {
      for (const c of pentagons.slice(i + j + 2)) {
        if (near(a, b) && near(a, c) && near(b, c)) {
          hexagons.push(a.clone().add(b).add(c).normalize());
        }
      }
    });
  });
  return { pentagons, hexagons };
}

function createBallMesh() {
  const { pentagons, hexagons } = createFaces();
  return new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: {
        pentagons: { value: pentagons },
        hexagons: { value: hexagons },
        lime: { value: LIME },
      },
      vertexShader: /* glsl */ `
        varying vec3 local, vNormal2, vView;
        void main() {
          local = position;
          vNormal2 = normalize(normalMatrix * normal);
          vec4 p = modelViewMatrix * vec4(position, 1.);
          vView = p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 pentagons[12];
        uniform vec3 hexagons[20];
        uniform vec3 lime;
        varying vec3 local, vNormal2, vView;
        void main() {
          // Eng yaqin ikki yuz orasidagi farq chokni beradi
          vec3 dir = normalize(local);
          float first = -1., second = -1., dark = 0.;
          for (int i = 0; i < 12; i++) {
            float x = dot(dir, pentagons[i]) / ${PENTAGON};
            if (x > first) { second = first; first = x; dark = 1.; }
            else if (x > second) second = x;
          }
          for (int i = 0; i < 20; i++) {
            float x = dot(dir, hexagons[i]) / ${HEXAGON};
            if (x > first) { second = first; first = x; dark = 0.; }
            else if (x > second) second = x;
          }
          float edge = first - second, seam = smoothstep(0., .020, edge);
          vec3 E = normalize(-vView), N = normalize(vNormal2);
          N = normalize(N - E * .25 * (1. - smoothstep(0., .05, edge)));

          vec3 skin = mix(vec3(.80), vec3(.018), dark) * mix(.12, 1., seam);
          vec3 L1 = normalize(vec3(-.7, .75, -.25));
          vec3 L2 = normalize(vec3(.8, .6, -.1));
          vec3 L3 = normalize(vec3(-.2, .7, .8));
          float diffuse = max(dot(N, L1), 0.) * .9
            + max(dot(N, L2), 0.) * .55 + max(dot(N, L3), 0.) * .34;
          float gloss = pow(max(dot(N, normalize(L1 + E)), 0.), 46.) * .7
            + pow(max(dot(N, normalize(L2 + E)), 0.), 46.) * .4
            + pow(max(dot(N, normalize(L3 + E)), 0.), 70.) * .25;
          vec3 color = skin * (diffuse + .05) + gloss * (.35 + .65 * seam);
          color += lime * .20 * max(-N.y, 0.) * (skin + .06);
          color += vec3(.10) * pow(1. - max(dot(N, E), 0.), 4.);
          gl_FragColor = vec4(color, 1.);${OUTPUT}
        }`,
    })
  );
}

function createGrass(
  random: () => number,
  uniforms: { time: { value: number }; ball: { value: THREE.Vector3 } }
) {
  const offsets = new Float32Array(BLADES * 3);
  const looks = new Float32Array(BLADES * 4);
  for (let i = 0; i < BLADES; i++) {
    const far = 0.28 + 5.2 * random() ** 2.1;
    const angle = (random() - 0.5) * 1.1;
    offsets.set(
      [
        Math.sin(angle) * far,
        1.02 - Math.cos(angle) * far,
        (0.0013 + 0.0011 * random() + 0.0006 * far) * (LITE ? 1.6 : 1),
      ],
      i * 3
    );
    looks.set(
      [random() * Math.PI * 2, 0.028 + 0.026 * random(), random(), random()],
      i * 4
    );
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-1, 0, 0, 1, 0, 0, 0.7, 0.5, 0, -0.7, 0.5, 0, 0, 1, 0],
      3
    )
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  // offset: joyi (x, z) va eni; look: egilish tomoni, bo'yi, kuchi, tusi
  geometry.setAttribute("offset", new THREE.InstancedBufferAttribute(offsets, 3));
  geometry.setAttribute("look", new THREE.InstancedBufferAttribute(looks, 4));
  geometry.instanceCount = BLADES;

  const grass = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...uniforms, lime: { value: LIME } },
      vertexShader: /* glsl */ `${NOISE}
        attribute vec3 offset;
        attribute vec4 look;
        uniform float time;
        uniform vec3 ball;
        varying float tip, tone, depth, shadow;
        void main() {
          float wind = noise(offset.xy * 2.2 + vec2(time * .8, time * .3)) - .5;
          vec2 toBall = offset.xy - ball.xz;
          float pressed = smoothstep(.10, .05, length(toBall)) * step(ball.y, .14);
          float tall = look.y * (1. - pressed * .72);
          float bend = position.y * position.y;
          vec2 lean = vec2(cos(look.x), sin(look.x)) * tall * (.25 + .5 * look.z) * bend
            + vec2(wind * .03 + .004, wind * .012) * bend;
          vec3 p = vec3(
            offset.x + position.x * offset.z + lean.x,
            position.y * tall,
            offset.y + lean.y);
          tip = position.y;
          tone = look.w;
          shadow = smoothstep(.17, .03, length(toBall - vec2(.02, 0.)));
          vec4 view = viewMatrix * vec4(p, 1.);
          depth = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 lime;
        varying float tip, tone, depth, shadow;
        void main() {
          vec3 color = lime * mix(.05, .62, tip * tip) * (.45 + .75 * tone);
          color *= 1. - shadow * .72;
          color = mix(color, lime * .30, smoothstep(1.4, 5., depth) * .8);
          color *= smoothstep(.30, .75, depth) * .75 + .25;
          gl_FragColor = vec4(color, 1.);${OUTPUT}
        }`,
    })
  );
  grass.frustumCulled = false;
  return grass;
}

/** Xira tribuna chiroqlari va ora-sira chaqnagan kameralar. */
function createCrowd(
  random: () => number,
  uniforms: { time: { value: number }; size: { value: number } }
) {
  const positions: number[] = [];
  const looks: number[] = [];
  for (let i = 0; i < 1500; i++) {
    const row = random();
    positions.push((random() - 0.5) * 34, 0.7 + 4.6 * row, -26 - 5 * row);
    looks.push(random() ** 3, random() * Math.PI * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute("look", new THREE.Float32BufferAttribute(looks, 2));
  return new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        attribute vec2 look;
        uniform float time, size;
        varying float alpha;
        void main() {
          float moment = floor(time * 5. + look.y * 3.);
          float flash = step(.985,
            fract(sin(look.y * 91.7 + moment * 12.99) * 437.5));
          alpha = .05 + .26 * look.x + flash * .8;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          gl_PointSize = size;
        }`,
      fragmentShader: /* glsl */ `
        varying float alpha;
        void main() {
          float d = length(gl_PointCoord - .5);
          gl_FragColor = vec4(vec3(1.), alpha * smoothstep(.5, .40, d));
        }`,
    })
  );
}

/** Har 7 soniyada ikki marta sakraydi, ikkinchisi pastroq. */
function bounceHeight(time: number) {
  const t = time % 7;
  const arc = (start: number, length: number, height: number) => {
    const u = (t - start) / length;
    return u >= 0 && u < 1 ? height * 4 * u * (1 - u) : 0;
  };
  return arc(0, 1.1, 0.17) + arc(1.1, 0.6, 0.051);
}

export function createBall(): SceneHandle {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#1b1b1f");
  const camera = new THREE.PerspectiveCamera(27, 1, 0.05, 80);
  const random = seededRandom(99);

  const ball = createBallMesh();
  const time = { value: 0 };
  const size = { value: 10 };
  const grass = createGrass(random, { time, ball: { value: ball.position } });
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 40),
    new THREE.MeshBasicMaterial({ color: LIME.clone().lerp(INK, 0.86) })
  );
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, -0.002, -16);
  scene.add(ball, grass, field, createCrowd(random, { time, size }));

  const axis = new THREE.Vector3(0.35, 0.25, 1).normalize();
  const turn = new THREE.Quaternion();

  return {
    scene,
    camera,
    update(frame) {
      const t = frame.time;
      const height = bounceHeight(t);
      ball.position.set(0.055 * Math.sin(t * 0.55), RADIUS + 0.012 + height, 0);
      turn.setFromAxisAngle(axis, -frame.delta * (0.5 + height * 9));
      ball.quaternion.premultiply(turn);
      time.value = t;
      size.value =
        frame.height * 0.03 * Math.min(window.devicePixelRatio || 1, 2);
      camera.position.set(Math.sin(t * 0.2) * 0.06, 0.135, 1.12);
      camera.lookAt(0, 0.165, 0);
      setProjection(camera, 27, frame);
    },
  };
}
