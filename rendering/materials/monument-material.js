/**
 * What monuments are made of, as years in the open leave it: bronze that has gone green where rain runs down it and shines where hands touch it, copper that
 * is green all over, marble and limestone with grey under every fold, polished or rough granite, gilding. The weather finds its own places: it lies on what
 * faces the sky, runs down what is upright, keeps in hollows and leaves edges bright. For anything that stands still.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createMonumentMaterial } from 'roamwright/rendering/materials/monument-material.js';
 *
 * const geometry = new THREE.CapsuleGeometry(0.4, 1.2);
 * const lion = new THREE.Mesh(geometry, createMonumentMaterial('marble', { age: 0.8 }));
 * const bull = new THREE.Mesh(geometry, createMonumentMaterial('bronze', { touched: [{ x: 0, y: 1.1, z: 2.2, r: 0.3 }] })); // its nose, in the world
 * ```
 *
 * @level matter
 * @need bronze, marble or granite of a statue that has stood in the rain for years
 * @module
 */
import * as THREE from 'three';

/**
 * What each stuff is, all colours sRGB: `colour`, itself; `film`, what the weather lays on it; `dirt`, what lies in its hollows; `bright`, where it is rubbed;
 * `metal` and `rough` as three.js has them, `filmRough` where the film lies; `grain`, how much its own colour is speckled, `grains` how fine, a metre; `veins`, 0 to 1;
 * `wave`, how uneven its face is.
 */
export const MONUMENT_STUFFS = Object.freeze({
  bronze: { colour: 0x6a6250, film: 0x748a7c, dirt: 0x1f1d18, bright: 0x9a7c4e, metal: 0.4, rough: 0.46, filmRough: 0.78, grain: 0.1, grains: 90, veins: 0, wave: 0.6 },
  copper: { colour: 0x5f8f7c, film: 0x8fb8a4, dirt: 0x2c3b33, bright: 0xb27a4c, metal: 0.15, rough: 0.7, filmRough: 0.85, grain: 0.12, grains: 60, veins: 0, wave: 0.5 },
  marble: { colour: 0xe6e2d8, film: 0x9b978b, dirt: 0x5b574d, bright: 0xf4f1ea, metal: 0, rough: 0.42, filmRough: 0.75, grain: 0.04, grains: 300, veins: 0.5, wave: 0.15 },
  limestone: { colour: 0xcfc3a6, film: 0x8b8574, dirt: 0x4f4a3f, bright: 0xded3b8, metal: 0, rough: 0.88, filmRough: 0.92, grain: 0.12, grains: 120, veins: 0, wave: 0.35 },
  granite: { colour: 0x8d8a84, film: 0x7e7c75, dirt: 0x45433f, bright: 0x9c9993, metal: 0, rough: 0.24, filmRough: 0.6, grain: 0.75, grains: 210, veins: 0, wave: 0.03 },
  gilding: { colour: 0xc9a24a, film: 0xa8894a, dirt: 0x5a4524, bright: 0xe2bd62, metal: 0.9, rough: 0.35, filmRough: 0.6, grain: 0.05, grains: 200, veins: 0, wave: 0.1 },
}); // prettier-ignore

const TOUCHED = 4; // places rubbed bright that one material knows

const NOISE = /* glsl */ `
float monHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float monNoise(vec3 p) {
  vec3 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u);
  return mix(mix(mix(monHash(i), monHash(i + vec3(1, 0, 0)), u.x), mix(monHash(i + vec3(0, 1, 0)), monHash(i + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(monHash(i + vec3(0, 0, 1)), monHash(i + vec3(1, 0, 1)), u.x), mix(monHash(i + vec3(0, 1, 1)), monHash(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
// a pattern that fades to its mean before it is finer than a pixel
float monSeen(vec3 p, float fine) { float wide = length(fwidth(p)) * fine; return mix(monNoise(p * fine), 0.5, smoothstep(0.35, 1.1, wide)); }`;

/**
 * @param {keyof typeof MONUMENT_STUFFS | object} [stuff='bronze'] One of {@link MONUMENT_STUFFS}, or what they say, of a stuff of your own.
 * @param {object} [o]
 * @param {number} [o.colour] Its own colour in place of the stuff's, sRGB. @param {number} [o.film] What the weather lays on it.
 * @param {number} [o.age=0.5] 0 fresh from the workshop, 1 a century of rain.
 * @param {{ x: number, y: number, z: number, r: number }[]} [o.touched=[]] Where hands rub it bright, in the world, metres; the first four.
 * @param {{ uniforms: object, declarations: string, light: Function }} [o.floods] What washes it by night, as `floodShader` (rendering/light/flood-light.js) makes it of a list of floodlights. @param {{ value: number }} [o.night] How much of the night there is, 0 to 1: a town's `uNight`; full night unless given.
 * @param {boolean} [o.painted=false] Whether the colours of its corners count too, for parts of several tones.
 * @param {number} [o.seed=1] Another run of the same rain.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createMonumentMaterial(
  stuff = 'bronze',
  { age = 0.5, touched = [], painted = false, floods, night = { value: 1 }, seed = 1, ...own } = {},
) {
  const known = typeof stuff === 'string' ? MONUMENT_STUFFS[stuff] : { ...MONUMENT_STUFFS.bronze, ...stuff };
  if (!known) throw new Error(`No monument is made of "${stuff}". There are ${Object.keys(MONUMENT_STUFFS).join(', ')}.`);
  const { colour, film, dirt, bright, metal, rough, filmRough, grain, grains, veins, wave } = { ...known, ...own },
    material = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, vertexColors: painted }),
    uniforms = {
      uMonFilm: { value: new THREE.Color(film) },
      uMonDirt: { value: new THREE.Color(dirt) },
      uMonBright: { value: new THREE.Color(bright) },
      uMonAge: { value: age },
      uMonHow: { value: new THREE.Vector4(filmRough, grain, grains, veins) },
      uMonWave: { value: wave },
      uMonSeed: { value: seed * 17.3 },
      uMonTouched: {
        value: Array.from({ length: TOUCHED }, (_, i) =>
          touched[i] ? new THREE.Vector4(touched[i].x, touched[i].y, touched[i].z, touched[i].r) : new THREE.Vector4(0, -1e4, 0, 1),
        ),
      },
    };
  if (floods) Object.assign(uniforms, floods.uniforms, { uMonNight: night });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMonAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMonAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec3 vMonAt; uniform vec3 uMonFilm, uMonDirt, uMonBright; uniform float uMonAge, uMonWave, uMonSeed; uniform vec4 uMonHow, uMonTouched[${TOUCHED}];
float monFilm, monRubbed;
${NOISE}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
vec3 monP = vMonAt + uMonSeed, monN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
{ // the face of a cast, or of stone that was hewn: never quite even
  float e = 0.012, w0 = monSeen(monP, 9.0) + 0.4 * monSeen(monP, 31.0);
  vec3 g = vec3(monSeen(monP + vec3(e, 0, 0), 9.0) + 0.4 * monSeen(monP + vec3(e, 0, 0), 31.0), monSeen(monP + vec3(0, e, 0), 9.0) + 0.4 * monSeen(monP + vec3(0, e, 0), 31.0),
                monSeen(monP + vec3(0, 0, e), 9.0) + 0.4 * monSeen(monP + vec3(0, 0, e), 31.0)) - w0;
  monN = normalize(monN - g * uMonWave * 1.1);
  normal = normalize((viewMatrix * vec4(monN, 0.0)).xyz);
}
{
  // how it bends: a fold holds dirt, an edge is rubbed clean
  vec3 px = dFdx(vMonAt), py = dFdy(vMonAt), nx = dFdx(vNormal), ny = dFdy(vNormal);
  vec3 vx = mat3(viewMatrix) * px, vy = mat3(viewMatrix) * py;
  float bend = clamp((dot(nx, vx) / max(dot(vx, vx), 1e-7) + dot(ny, vy) / max(dot(vy, vy), 1e-7)) * 0.02, -1.0, 1.0);
  float up = monN.y, side = 1.0 - abs(up);
  float broad = monSeen(monP, 2.3), cloudy = monSeen(monP, 7.0);
  // rain runs in threads down what is upright, long and narrow, some broad
  vec3 thread = vec3(monP.x, monP.y * 0.055, monP.z);
  float runs = smoothstep(0.54, 0.84, monSeen(thread, 34.0) * 0.45 + monSeen(thread + 3.1, 95.0) * 0.35 + broad * 0.35);
  float lies = smoothstep(0.15, 0.85, up + (cloudy - 0.5) * 0.7);
  monFilm = clamp((lies * 0.95 + runs * side * 0.9 + (broad - 0.45) * 0.35) * uMonAge * 1.35, 0.0, 0.92);
  float hollow = clamp(-bend * 0.9 - 0.06, 0.0, 0.7) + smoothstep(0.35, 0.95, -up) * 0.55;
  float grain = monSeen(monP, uMonHow.z), other = monSeen(monP + 9.0, uMonHow.z * 0.55);
  float vein = uMonHow.w > 0.0 ? smoothstep(0.055, 0.0, abs(monSeen(monP + broad * 0.7, 2.1) - 0.5)) * uMonHow.w * 0.45 : 0.0;
  vec3 tone = diffuseColor.rgb * (1.0 + (grain - 0.5) * uMonHow.y * 1.5 + (step(0.62, other) - 0.35) * uMonHow.y * 0.5);
  tone = mix(tone, uMonDirt, vein);
  tone = mix(tone, uMonBright * (0.75 + 0.5 * cloudy), clamp(bend * 0.9, 0.0, 0.3) * (1.0 - lies));
  tone = mix(tone, uMonFilm * (0.8 + 0.4 * cloudy), monFilm);
  tone = mix(tone, uMonDirt, clamp(hollow, 0.0, 1.0) * (0.35 + 0.45 * uMonAge));
  monRubbed = 0.0;
  for (int i = 0; i < ${TOUCHED}; i++) monRubbed = max(monRubbed, 1.0 - smoothstep(0.45, 1.0, distance(vMonAt, uMonTouched[i].xyz) / uMonTouched[i].w + (cloudy - 0.5) * 0.5));
  tone = mix(tone, uMonBright, monRubbed * 0.85);
  diffuseColor.rgb = tone;
  roughnessFactor = clamp(mix(mix(roughnessFactor, uMonHow.x, monFilm), roughnessFactor * 0.55, monRubbed) + (cloudy - 0.5) * 0.12, 0.05, 1.0);
  metalnessFactor *= 1.0 - 0.8 * monFilm * (1.0 - monRubbed);
}`,
      );
    if (!floods) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('float monFilm, monRubbed;', `float monFilm, monRubbed; uniform float uMonNight;\n${floods.declarations}`)
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
if (uMonNight > 0.0) {
  // a cast throws it back by its film and its polish both, so that its own metal does not swallow it
  vec3 monLit = ${floods.light('vMonAt', 'monN')} * uMonNight;
  reflectedLight.directDiffuse += monLit * (diffuseColor.rgb * 1.25 + 0.012) * RECIPROCAL_PI;
}`,
      );
  };
  material.customProgramCacheKey = () => `roamwright-monument-2${floods ? `-${floods.uniforms.uFloodAt.value.length}` : ''}`;
  material.userData.uniforms = uniforms;
  return material;
}
