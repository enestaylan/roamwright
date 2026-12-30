/**
 * Flags on their poles, moving in the wind: each cloth hangs from a pole that leans out of a wall or stands on a roof, its folds run out from the pole to its free end and it
 * lifts with the gusts. One draw for all of them.
 *
 * ```js
 * import { createFrontFlags } from 'roamwright/rendering/towns/front-flags.js';
 * import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
 *
 * const flags = createFrontFlags([
 *   { x: 0, y: 7, z: 0, ax: 0, az: 1, kind: 'striped', colours: [0x9c1c28, 0xe9e5da, 0x20305c] },
 *   { x: 5, y: 0, z: 0, ax: 0, az: 1, kind: 'crescent', colours: [0x1f5a3c, 0xffffff], lean: Math.PI / 2, long: 9 },
 *   { x: 8, y: 12, z: 0, ax: 0, az: 1, kind: 'disc', lean: Math.PI / 2, long: 5 }, // roof mast
 *   { x: 2, y: 1, z: 4, ax: 1, az: 0, kind: 'halves', size: [0.4, 0.6], long: 1 }, // course marker
 * ], { uniforms: cityUniforms(), wind: [2, 0.6] });
 * scene.add(flags.mesh);
 * flags.update(seconds); // each frame
 * ```
 *
 * @level part
 * @need flags that wave on houses or on roofs
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { screenLightRead, screenLightUniforms } from '../light/screen-light-read.js';

/**
 * What may be on a flag, by three colours: bars across with a field of dots at the pole, two halves, a disc on a plain cloth between two edges, a crescent open to the free end with a star in
 * it (the first colour's cloth, the second's figure), or two halves, the first the lower, under a disc.
 */
export const FLAG_KINDS = Object.freeze({ striped: 0, halves: 1, disc: 2, crescent: 3, sealed: 4 });

const ALONG = 5, // pieces of a cloth along its pole
  OFF = 12, // and away from it
  ROUND = 7, // sides of a pole
  POLE = { long: 2.6, thick: 0.028, lean: 0.62, ball: 0.055 },
  METAL = [0.42, 0.4, 0.34],
  SIZE = [1.3, 2.1],
  COLOURS = [0x8c1c22, 0xe8e2d2, 0x1d2f55];

const head = /* glsl */ `
attribute vec3 aRoot, aPole; attribute vec4 aCloth, aFlag; attribute vec3 aOne, aTwo, aThree;
varying vec2 vCloth; varying vec4 vFlag; varying vec3 vOne, vTwo, vThree, vFlagAt, vFlagWay;
uniform float uFlagSeconds; uniform vec2 uFlagWind;
// where a point of the cloth is: \`a\` metres along the pole, \`b\` away from it
vec3 clothAt(vec3 root, vec3 pole, float a, float b, float wide, float own) {
  vec3 side = normalize(vec3(-pole.z, 0.0, pole.x) + vec3(1e-4, 0.0, 0.0)); float far = b / wide, gust = 0.55 + 0.45 * sin(uFlagSeconds * 0.37 + own * 6.0) * sin(uFlagSeconds * 0.23 + root.x * 0.05);
  float blown = length(uFlagWind) * gust, lift = clamp(blown * 0.16, 0.0, 0.8);
  vec3 wind = vec3(uFlagWind.x, 0.0, uFlagWind.y) / max(length(uFlagWind), 1e-3), away = normalize(vec3(0.0, -1.0, 0.0) + wind * lift * (0.4 + far));
  float swell = (0.05 + 0.055 * blown) * far * (1.0 - 0.3 * far), run = b * 4.6 - uFlagSeconds * (2.2 + blown) + own * 40.0;
  // folds that hang from the pole and waves that run to the free end
  float fold = swell * sin(run + a * 1.7) + 0.35 * swell * sin(run * 1.9 + a * 4.0) + 0.045 * smoothstep(0.0, 0.5, far) * sin(a * 11.0 + own * 9.0);
  return root + pole * (a - 0.16 * far * far * wide * dot(pole, vec3(0.0, 1.0, 0.0))) + away * b * (1.0 - 0.05 * blown * far) + side * fold;
}`;

const declarations = /* glsl */ `
varying vec2 vCloth; varying vec4 vFlag; varying vec3 vOne, vTwo, vThree, vFlagAt, vFlagWay;
${screenLightRead}
vec3 flagInk() {
  if (vFlag.x < -0.5) return vOne; vec2 at = vCloth, w = fwidth(at) * 0.75 + 1e-4;
  if (vFlag.x < 0.5) {
    // thirteen bars from the pole outwards, and at its head a field with rows of dots
    float bar = at.x * 13.0, edge = 13.0 * w.x, odd = abs(mod(bar + 0.5, 2.0) - 1.0) - 0.5; vec3 ink = mix(vOne, vTwo, smoothstep(-edge, edge, -odd));
    if (edge > 0.8) ink = mix(vOne, vTwo, 0.46);
    vec2 field = vec2((1.0 - at.x) * 13.0 / 7.0, at.y / 0.4); if (field.x > 1.0 || field.y > 1.0) return ink;
    vec2 cell = field * vec2(4.5, 5.5), off = (fract(cell) - 0.5) * vec2(1.0, 0.95), other = (fract(cell + 0.5) - 0.5) * vec2(1.0, 0.95); float soft = max(w.x, w.y) * 12.0; float star = max(smoothstep(0.24 + soft, 0.24 - soft, length(off)), smoothstep(0.24 + soft, 0.24 - soft, length(other)));
    return mix(vThree, vTwo, soft > 0.5 ? 0.25 : star);
  }
  if (vFlag.x < 1.5) return mix(vOne, vTwo, smoothstep(0.5 - w.x, 0.5 + w.x, at.x));
  if (vFlag.x > 2.5) {
    // metres as shares of the cloth's height, from the middle of the pole's side outwards
    vec2 on = vec2(at.y * vFlag.z, at.x - 0.5); float soft = max(w.x, w.y * vFlag.z);
    if (vFlag.x > 3.5) return mix(mix(vOne, vTwo, smoothstep(0.5 - w.x, 0.5 + w.x, at.x)), vThree, smoothstep(0.3 + soft, 0.3 - soft, length(on - vec2(0.5 * vFlag.z, 0.0))));
    float moon = smoothstep(0.25 + soft, 0.25 - soft, length(on - vec2(0.5, 0.0))) * smoothstep(0.2 - soft, 0.2 + soft, length(on - vec2(0.5625, 0.0)));
    vec2 far = on - vec2(0.82, 0.0); float turn = mod(atan(far.y, -far.x) + 0.6283185, 1.2566371) - 0.6283185; vec2 near = length(far) * vec2(cos(turn), abs(sin(turn)));
    // the star's edge runs from its point to the notch between two
    float star = smoothstep(soft, -soft, dot(near - vec2(0.125, 0.0), vec2(0.309017, 0.951057)));
    return mix(vOne, vTwo, max(moon, star));
  }
  float edge = smoothstep(0.1 + w.x, 0.1 - w.x, min(at.x, 1.0 - at.x)), r = length((at - vec2(0.5, 0.42)) * vec2(1.0, vFlag.z)); return mix(mix(vOne, vThree, edge), vTwo, smoothstep(0.26 + w.x, 0.26 - w.x, r));
}`;

// The poles and the cloths as one geometry; a pole's corners are placed here, a cloth's in the shader.
function flagGeometry(rows, random) {
  const [position, normal, cloth, flag, root, pole, one, two, three, index] = Array.from({ length: 10 }, () => []),
    paint = new THREE.Color();
  for (const {
    x,
    y,
    z,
    ax,
    az,
    lean = POLE.lean,
    long = POLE.long,
    size: [high, wide] = SIZE,
    kind = 'halves',
    colours = COLOURS,
  } of rows) {
    if (!(kind in FLAG_KINDS)) throw new RangeError(`No flag "${kind}": ${Object.keys(FLAG_KINDS).join(', ')}`);
    const [c, s] = [Math.cos(lean), Math.sin(lean)],
      way = [ax * c, s, az * c],
      side = [-az, 0, ax],
      over = [-ax * s, c, -az * s],
      own = random(),
      inks = colours.map(hex => paint.setHex(hex).toArray()),
      add = (place, looks, at, look, colourOf = inks) => {
        position.push(...place);
        normal.push(...looks);
        cloth.push(...at);
        flag.push(...look);
        root.push(x, y, z);
        pole.push(...way);
        one.push(...colourOf[0]);
        two.push(...(colourOf[1] ?? colourOf[0]));
        three.push(...(colourOf[2] ?? colourOf[0]));
      },
      grid = (first, columns, count) => {
        for (let i = 0; i < count; i++)
          for (let k = 0; k < columns - 1; k++) {
            const at = first + i * columns + k;
            index.push(at, at + 1, at + columns, at + 1, at + columns + 1, at + columns);
          }
      };
    // the pole with a ball at its end: `[metres along, radius]`
    const profile = [[0, POLE.thick], [long, POLE.thick * 0.7], [long + 0.01, POLE.ball * 0.6], [long + POLE.ball, POLE.ball], [long + POLE.ball * 1.8, POLE.ball * 0.6], [long + POLE.ball * 2, 0.001]], // prettier-ignore
      first = position.length / 3;
    for (const [along, radius] of profile)
      for (let k = 0; k <= ROUND; k++) {
        const angle = (k / ROUND) * Math.PI * 2,
          looks = side.map((value, i) => value * Math.cos(angle) + over[i] * Math.sin(angle));
        add(
          [x, y, z].map((value, i) => value + way[i] * along + looks[i] * radius),
          looks,
          [0, 0, 0, 0],
          [-1, own, 1, 0],
          [METAL],
        );
      }
    grid(first, ROUND + 1, profile.length - 1);
    const from = position.length / 3;
    for (let i = 0; i <= OFF; i++)
      for (let k = 0; k <= ALONG; k++) {
        const [a, b] = [long - high - 0.06 + (high * k) / ALONG, (wide * i) / OFF];
        add(
          [x + way[0] * a, y + way[1] * a - b, z + way[2] * a],
          side,
          [a, b, k / ALONG, i / OFF],
          [FLAG_KINDS[kind], own, wide / high, wide],
        );
      }
    grid(from, ALONG + 1, OFF);
  }
  const geometry = new THREE.BufferGeometry(),
    put = (name, values, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  put('position', position, 3);
  put('normal', normal, 3);
  put('aCloth', cloth, 4);
  put('aFlag', flag, 4);
  put('aRoot', root, 3);
  put('aPole', pole, 3);
  put('aOne', one, 3);
  put('aTwo', two, 3);
  put('aThree', three, 3);
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * @param {import('../../geometry/towns/front-flags.js').FrontFlag[]} rows Where each is and what is on it.
 * @param {object} [o]
 * @param {object} [o.uniforms] What the town's surfaces share (`cityUniforms`): the light of its screens falls on them. @param {number[]} [o.wind=[1.4, 0.7]] Where the wind blows to, `[x, z]` metres a second; it comes in gusts.
 * @param {number} [o.seed=3]
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number) => void, dispose: () => void }}
 */
export function createFrontFlags(rows, { uniforms = {}, wind = [1.4, 0.7], seed = 3 } = {}) {
  const own = { uFlagSeconds: { value: 0 }, uFlagWind: { value: new THREE.Vector2(...wind) } },
    { uScreenLight, uScreenLightRect, uScreenLightGrid } = uniforms.uScreenLight ? uniforms : screenLightUniforms(),
    material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.82, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own, { uScreenLight, uScreenLightRect, uScreenLightGrid });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 clothPlace = position, objectNormal = normal;
        if (aFlag.x > -0.5) {
          clothPlace = clothAt(aRoot, aPole, aCloth.x, aCloth.y, aFlag.w, aFlag.y); float step_ = 0.03;
          vec3 up = clothAt(aRoot, aPole, aCloth.x + step_, aCloth.y, aFlag.w, aFlag.y) - clothPlace, on = clothAt(aRoot, aPole, aCloth.x, aCloth.y + step_, aFlag.w, aFlag.y) - clothPlace;
          objectNormal = normalize(cross(up, on));
        }
        vCloth = aCloth.zw; vFlag = aFlag; vOne = aOne; vTwo = aTwo; vThree = aThree; vFlagAt = clothPlace; vFlagWay = objectNormal;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = clothPlace;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${declarations}`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = flagInk();')
      .replace(
        '#include <emissivemap_fragment>',
        'vec3 flagWay = normalize(vFlagWay) * (gl_FrontFacing ? 1.0 : -1.0); totalEmissiveRadiance += diffuseColor.rgb * (screenLightAt(vFlagAt, flagWay) + 0.4 * screenLightAt(vFlagAt, -flagWay));',
      );
  };
  material.customProgramCacheKey = () => 'front-flags';
  const mesh = new THREE.Mesh(flagGeometry(rows, mulberry32(seed)), material);
  mesh.name = 'front flags';
  mesh.receiveShadow = true;
  return {
    mesh,
    update(seconds) {
      own.uFlagSeconds.value = seconds;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
