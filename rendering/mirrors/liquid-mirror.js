/**
 * A door of standing liquid metal (`createLiquidMirror`): a round-headed opening filled from its threshold to its crown with a
 * mirror that is never quite still. What touches it sends a ring out over its face, past the frame, and the ring comes back in and
 * closes where it began. The face gives back the room before it without a second draw of the scene: each pixel follows the view
 * reflected off the moving surface to the floor, wall or vault it meets, past the room's lights and past the people standing
 * there, who show as the dim, wavering shapes a bad mirror makes of them. It hides whatever is put through it, from both sides.
 *
 * ```js
 * const door = createLiquidMirror({ width: 3, height: 4, front: { min: [-5, 0, 0], max: [5, 6, 12] } });
 * scene.add(door.mesh);
 * door.update(seconds);
 * door.touch(0.5, 1.2);
 * ```
 *
 * @level part
 * @need a magic mirror: a door of quicksilver that ripples when it is touched
 * @module
 */
import * as THREE from 'three';
import { archHalfWidth, portalVeilArrays } from '../../geometry/rooms/portal-veil.js';
import { driftNoiseGLSL } from '../materials/drift-noise-glsl.js';

const TOUCHES = 6, // rings alive at once: a seventh takes the oldest one's place
  FIGURES = 3, // people shown in it
  LIGHTS = 6; // lights shown in it

/** Default look of a door of liquid metal and of the room it shows. Metres and seconds; colours linear RGB, as lit in the room. */
export const LIQUID_MIRROR_LOOK = Object.freeze({
  metal: Object.freeze([0.8, 0.85, 0.88]), // what the metal gives back of what falls on it
  floor: Object.freeze([0.05, 0.055, 0.06]),
  wall: Object.freeze([0.09, 0.1, 0.11]),
  ceiling: Object.freeze([0.03, 0.034, 0.04]),
  shimmer: 0.05, // slope of the slow swell that never leaves its face
  swell: 1.7, // metres from crest to crest of that swell
  speed: 1.05, // metres a second a ring travels
  wave: 0.17, // metres from crest to crest within a ring
  band: 0.26, // metres either side of a ring's front that its crests take up
  height: 0.011, // metres its first crest stands off the face, touched with a strength of 1
  beyond: 0.5, // metres past the frame a ring goes before it turns back
  lost: 0.12, // share of a ring lost every second
  rim: 0.07, // metres over which the face bends to its frame
  dim: 0.045, // how much darker a surface shows for each metre the reflected view crosses to it
});

/**
 * How high a ring stands off the face.
 * @param {number} distance - Metres from where the face was touched.
 * @param {number} age - Seconds since.
 * @param {number} reach - Metres it travels before it turns back.
 * @param {typeof LIQUID_MIRROR_LOOK} [look=LIQUID_MIRROR_LOOK]
 * @returns {number} Metres, for a touch of strength 1.
 */
export function mirrorRing(distance, age, reach, look = LIQUID_MIRROR_LOOK) {
  const gone = age * look.speed;
  if (age < 0 || gone > 2 * reach + look.band) return 0;
  const front = gone < reach ? gone : 2 * reach - gone,
    off = distance - front,
    spread = 1 / Math.sqrt(1 + 3 * distance);
  return (
    look.height * spread * Math.exp(-((off / look.band) ** 2)) * Math.cos((off * 2 * Math.PI) / look.wave) * Math.exp(-look.lost * age)
  );
}

const vertexShader = /* glsl */ `
varying vec3 vWorld, vAcross, vUp, vOut;
varying vec2 vMetres;
void main() {
  vMetres = position.xy;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vAcross = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
  vUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  vOut = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragmentShader = /* glsl */ `
#define TOUCHES ${TOUCHES}
#define FIGURES ${FIGURES}
#define LIGHTS ${LIGHTS}
uniform vec3 uMetal, uFloor, uWall, uCeiling, uFrontMin, uFrontMax, uBackMin, uBackMax;
uniform vec4 uTouches[TOUCHES], uFigures[FIGURES], uLights[LIGHTS];
uniform vec3 uFigureColours[FIGURES], uLightColours[LIGHTS];
uniform float uReaches[TOUCHES];
uniform float uTime, uLight, uShimmer, uSwell, uSpeed, uWave, uBand, uHeight, uLost, uRim, uDim, uHalf, uCrown;
varying vec3 vWorld, vAcross, vUp, vOut;
varying vec2 vMetres;
${driftNoiseGLSL}
// the slope of one ring at a point, across and up the face (the derivative of mirrorRing)
vec2 ringSlope(vec2 m, vec4 touched, float reach) {
  float age = uTime - touched.z, gone = age * uSpeed;
  if (touched.w <= 0.0 || age < 0.0 || gone > 2.0 * reach + uBand) return vec2(0.0);
  vec2 from = m - touched.xy;
  float r = length(from), front = gone < reach ? gone : 2.0 * reach - gone, off = r - front;
  if (abs(off) > uBand * 2.4) return vec2(0.0);
  float k = 6.2831853 / uWave, crest = exp(-(off * off) / (uBand * uBand)),
    slope = -crest * (k * sin(off * k) + 2.0 * off / (uBand * uBand) * cos(off * k)),
    fine = 1.0 - smoothstep(0.25, 0.7, fwidth(off) / uWave); // gone where its crests would be finer than the pixels
  return from / max(r, 0.02) * smoothstep(0.0, 0.06, r) * slope * uHeight * touched.w * fine * exp(-uLost * age) / sqrt(1.0 + 3.0 * r);
}
void main() {
  float face = gl_FrontFacing ? 1.0 : -1.0;
  vec2 m = vMetres, slope = vec2(0.0);
  for (int i = 0; i < TOUCHES; i++) slope += ringSlope(m, uTouches[i], uReaches[i]);
  // the slow swell: two drifting folds across one another, their slope taken by a small step
  vec2 s = m / uSwell, a = s * vec2(1.0, 0.62) + vec2(uTime * 0.05, -uTime * 0.11), b = s * vec2(1.9, 1.3) + vec2(-uTime * 0.09, uTime * 0.06) + 7.3;
  float n = noise2(a) + 0.5 * noise2(b);
  slope += uShimmer * vec2(noise2(a + vec2(0.1, 0.0)) + 0.5 * noise2(b + vec2(0.1, 0.0)) - n, noise2(a + vec2(0.0, 0.1)) + 0.5 * noise2(b + vec2(0.0, 0.1)) - n) * 10.0;
  // the skin of the liquid climbs a little to its frame all the way round
  float spring = uCrown - uHalf;
  vec2 fromHead = vec2(m.x, max(0.0, m.y - spring));
  float inset = min(uHalf - length(fromHead), m.y);
  float climb = 1.0 - smoothstep(0.0, uRim, inset);
  vec2 outward = m.y < uRim && inset == m.y ? vec2(0.0, -1.0) : normalize(fromHead + vec2(1e-5, 0.0));
  slope += outward * climb * climb * 0.9;
  vec3 normal = normalize(vOut * face - (vAcross * slope.x + vUp * slope.y) * 1.0);
  vec3 view = normalize(vWorld - cameraPosition), ray = reflect(view, normal);
  // a view thrown back into the metal by a steep slope grazes along it instead
  ray = normalize(ray + vOut * face * max(0.0, 0.02 - dot(ray, vOut * face)));
  vec3 low = face > 0.0 ? uFrontMin : uBackMin, high = face > 0.0 ? uFrontMax : uBackMax;
  vec3 safe = ray + vec3(equal(ray, vec3(0.0))) * 1e-4, out3 = max((high - vWorld) / safe, (low - vWorld) / safe);
  float t = max(0.0, min(min(out3.x, out3.y), out3.z));
  vec3 hit = vWorld + ray * t, colour;
  if (t >= out3.y - 1e-4) colour = ray.y < 0.0 ? uFloor : uCeiling;
  else colour = uWall * mix(1.0, 0.45, smoothstep(0.35, 1.0, (hit.y - low.y) / (high.y - low.y)));
  // the unevenness of what it shows, told from the room's corner and gone where it would be finer than the pixels
  vec2 patch2 = (hit.xz - low.xz) * 1.3 + (hit.y - low.y) * 0.9, wide2 = fwidth(patch2);
  colour *= mix(1.0, 0.7 + 0.6 * noise2(patch2), 1.0 - smoothstep(0.2, 0.6, max(wide2.x, wide2.y)));
  colour /= 1.0 + uDim * t;
  for (int i = 0; i < LIGHTS; i++) {
    vec3 to = uLights[i].xyz - vWorld;
    float along = clamp(dot(to, ray), 0.0, t + uLights[i].w), miss = length(to - ray * along) / max(uLights[i].w, 1e-3);
    colour += uLightColours[i] * exp(-miss * miss * 2.0);
  }
  for (int i = 0; i < FIGURES; i++) {
    float tall = uFigures[i].w;
    if (tall <= 0.0) continue;
    // where the view passes the upright line of a person, and how near: a body widest at the shoulders, a head on it
    vec3 to = uFigures[i].xyz - vWorld;
    vec2 flatRay = ray.xz;
    float along = dot(to.xz, flatRay) / max(dot(flatRay, flatRay), 1e-4);
    if (along <= 0.0 || along > t + 0.4) continue;
    vec3 passed = ray * along - to;
    float up = passed.y / tall, off = length(passed.xz) / tall, wide3 = fwidth(off) + fwidth(up);
    if (up < -0.05 || up > 1.05) continue;
    float soft = 0.014 + 0.012 * along + 2.0 * min(wide3, 0.04),
      // half the breadth of a clothed body at each height: feet, the coat's hem, the waist, the slope of the shoulders, the neck
      body = mix(0.075, 0.1, smoothstep(0.0, 0.3, up));
    body = mix(body, 0.082, smoothstep(0.42, 0.6, up));
    body = mix(body, 0.128, smoothstep(0.6, 0.77, up));
    body = mix(body, 0.03, smoothstep(0.785, 0.865, up));
    float head = sqrt(max(0.0, 1.0 - pow((up - 0.932) / 0.066, 2.0))) * 0.046,
      wide = max(body * (1.0 - smoothstep(0.9, 0.93, up)), head),
      there = (1.0 - smoothstep(wide - soft, wide + soft, off)) * smoothstep(-soft, soft, up) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, up)),
      // the legs part below the hem
      parted = (1.0 - smoothstep(0.3, 0.4, up)) * (1.0 - smoothstep(0.008, 0.02 + soft, off)),
      // it stands round, and its folds, its belt and its face are not of one shade
      round3 = sqrt(max(0.0, 1.0 - pow(off / (wide + soft), 2.0))),
      tone = (0.35 + 0.95 * round3) * (0.7 + 0.6 * noise2(vec2(up * 21.0, off * 30.0 + float(i) * 7.0)))
        * (1.0 + 1.6 * smoothstep(0.86, 0.9, up)) * (0.6 + 0.4 * smoothstep(0.0, 0.02, abs(up - 0.57)));
    colour = mix(colour, (uFigureColours[i] + 0.1 * uWall) * tone / (1.0 + uDim * along), there * (1.0 - 0.8 * parted) * 0.94);
  }
  // seen aslant every metal gives back all of the light
  float aslant = pow(1.0 - clamp(dot(-view, normal), 0.0, 1.0), 5.0);
  colour *= mix(uMetal, vec3(1.0), aslant) * uLight;
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Creates a door of liquid metal standing on its threshold at the origin and facing +z (place and turn its `mesh`).
 * @param {object} options
 * @param {number} [options.width=3] - Metres between the jambs.
 * @param {number} [options.height=4.4] - Metres from the threshold to the crown.
 * @param {{ min: number[], max: number[] }} options.front - The box of the room before it (its +z side), world metres.
 * @param {{ min: number[], max: number[] }} [options.back] - Of the room behind it; the same as `front` when not given.
 * @param {{ at: number[], radius: number, color: number[] }[]} [options.lights=[]] - Lights seen in it: where (world metres), how
 *   wide each glows, and its linear RGB. The first six show.
 * @param {number[]} [options.metal] - And the rest of {@link LIQUID_MIRROR_LOOK}.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, touch: (x: number, y: number, strength?: number) => void,
 *   show: (index: number, x: number, y: number, z: number, tall: number, color?: number[]) => void,
 *   inside: (x: number, y: number) => boolean, update: (seconds: number, light?: number) => void, still: () => void,
 *   dispose: () => void }} `touch` starts a ring at a point of the face (metres across from its middle and up from the
 *   threshold); `show` stands a person of `tall` metres at a world point in the reflection (0 takes them out of it); `inside`
 *   tells whether a point of its plane lies in the opening; `update` sets its clock and the room's light; `still` quiets it.
 */
export function createLiquidMirror(options) {
  const look = { ...LIQUID_MIRROR_LOOK, ...options },
    width = options.width ?? 3,
    height = Math.max(options.height ?? 4.4, width / 2),
    back = options.back ?? options.front,
    lights = options.lights ?? [],
    vec = c => new THREE.Vector3(...c),
    many = (n, make) => Array.from({ length: n }, (_, i) => make(i)),
    arrays = portalVeilArrays({ width, height, across: 2, up: 32 }),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
  geometry.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  geometry.computeBoundingSphere();
  const touches = many(TOUCHES, () => new THREE.Vector4(0, 0, -1e4, 0)),
    reaches = new Array(TOUCHES).fill(1),
    figures = many(FIGURES, () => new THREE.Vector4()),
    figureColours = many(FIGURES, () => new THREE.Vector3(0.036, 0.031, 0.027)),
    uniforms = {
      uMetal: { value: vec(look.metal) },
      uFloor: { value: vec(look.floor) },
      uWall: { value: vec(look.wall) },
      uCeiling: { value: vec(look.ceiling) },
      uFrontMin: { value: vec(options.front.min) },
      uFrontMax: { value: vec(options.front.max) },
      uBackMin: { value: vec(back.min) },
      uBackMax: { value: vec(back.max) },
      uTouches: { value: touches },
      uReaches: { value: reaches },
      uFigures: { value: figures },
      uFigureColours: { value: figureColours },
      uLights: {
        value: many(LIGHTS, i => (lights[i] ? new THREE.Vector4(...lights[i].at, lights[i].radius) : new THREE.Vector4(0, 0, 0, 1))),
      },
      uLightColours: { value: many(LIGHTS, i => vec(lights[i]?.color ?? [0, 0, 0])) },
      uTime: { value: 0 },
      uLight: { value: 1 },
      uShimmer: { value: look.shimmer },
      uSwell: { value: look.swell },
      uSpeed: { value: look.speed },
      uWave: { value: look.wave },
      uBand: { value: look.band },
      uHeight: { value: look.height },
      uLost: { value: look.lost },
      uRim: { value: look.rim },
      uDim: { value: look.dim },
      uHalf: { value: width / 2 },
      uCrown: { value: height },
    },
    material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, fog: false }),
    mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = false;
  options.parent?.add(mesh);
  let next = 0;
  return {
    mesh,
    touch(x, y, strength = 1) {
      touches[next].set(x, y, uniforms.uTime.value, strength);
      // as far as the corner of the opening furthest from it, and on
      reaches[next] = Math.hypot(width / 2 + Math.abs(x), Math.max(y, height - y)) + look.beyond;
      next = (next + 1) % TOUCHES;
    },
    show(index, x, y, z, tall, color) {
      figures[index].set(x, y, z, tall);
      if (color) figureColours[index].fromArray(color);
    },
    inside: (x, y) => y >= 0 && y <= height && Math.abs(x) <= archHalfWidth(y, width, height),
    update(seconds, light = 1) {
      uniforms.uTime.value = seconds;
      uniforms.uLight.value = light;
    },
    still() {
      for (const touched of touches) touched.w = 0;
      for (const figure of figures) figure.w = 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
