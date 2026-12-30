/**
 * The water of basins and pools of any outline (`basinArea`, geometry/ground/basin.js): clear when one looks down into it, a mirror of the sky from the
 * side, stirred by a light wind, with rings that run out from where its jets fall back; and those jets. All sheets are one draw, the jets two more.
 *
 * ```js
 * import * as THREE from 'three';
 * import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
 * import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';
 *
 * const pool = basinArea({ points: roundOutline(0, 0, 5), y: 0, jets: [{ x: 0, z: 0, high: 2 }] }),
 *   water = createBasinWater({ parent: new THREE.Group(), basins: [pool] });
 * water.update(1 / 60); // each frame, the seconds since the last
 * ```
 *
 * @level place
 * @need the water and the jets of a fountain, a basin or a pool of any outline
 * @module
 */
import * as THREE from 'three';
import { waterJetArrays } from '../../geometry/land/water-jet.js';
import { convexParts } from '../../math/plane/polygon-cut.js';
import { GRAVITY } from '../../motion/physics/free-fall.js';
import { createThrownDrops } from './thrown-drops.js';
import { createWaterJets } from './water-jets.js';

const MOST_RINGS = 24, // places whose rings the water knows
  LEAN = 0.35; // metres a jet that goes straight up comes down beside where it rose

/** What the water has that does not say. */
export const BASIN_WATER = Object.freeze({
  color: 0x24474a, // what its depth hides the floor behind, sRGB
  clear: 1.1, // metres of depth at which half the floor is hidden
  skyShare: 1, // share of open sky reflected between the trees and walls around the pool, 0 to 1
  wind: 0.5, // how stirred it is, 0 to 1
  around: 0, // how high what stands about it rises over the water as the water mirrors it, the sine of its angle; 0 mirrors sky alone
  foam: 0, // how white it is where a jet falls in, 0 to 1
  dapple: 0, // how bright the net of light is that its waves throw on the floor in the sun, 0 to 1
});

/**
 * How a jet of a basin is thrown, as `createWaterJets` takes it.
 *
 * @param {{ x: number, y: number, z: number, high: number, thick: number, toX?: number, toZ?: number, drops?: number }} jet As `basinArea` gives it; of so many `drops` where it breaks.
 * @param {number} [number=0] Its own, for the way it leans.
 * @returns {object}
 */
export function jetThrown({ x, y, z, high, thick, toX, toZ, drops }, number = 0) {
  const lean = number * 2.4,
    [dx, dz] = toX === undefined ? [Math.sin(lean) * LEAN, Math.cos(lean) * LEAN] : [toX - x, toZ - z],
    up = Math.sqrt(2 * GRAVITY * high),
    away = (Math.hypot(dx, dz) * GRAVITY) / (2 * up);
  return {
    ...{ x, y, z, thick, foot: y, seed: number + 1 },
    ...{ speed: Math.hypot(up, away), rises: Math.atan2(up, away), turn: Math.atan2(dx, dz) },
    ...{ spreads: 0.05, breaks: high * 0.5, ...(drops && { drops }) },
  };
}

// The colour of a sheet and how clear it is, `1 / (1 + clear)`: 1, as where a geometry has no such attribute, for as the stuff has it.
const hueOf = ({ color, clear }, look) => {
  if (color === undefined && clear === undefined) return [0, 0, 0, 1];
  const { r, g, b } = new THREE.Color(color ?? look.color);
  return [r, g, b, 1 / (1 + Math.max(1e-3, clear ?? look.clear))];
};

function sheetGeometry(sheets, look) {
  const position = [],
    deep = [],
    hues = [],
    isTold = sheets.some(({ color, clear }) => color !== undefined || clear !== undefined);
  for (const { points, y, depth, ...own } of sheets) {
    const hue = hueOf(own, look);
    for (const part of convexParts(points))
      for (let i = 1; i + 1 < part.length; i++)
        for (const [x, z] of [part[0], part[i], part[i + 1]]) {
          position.push(x, y, z);
          deep.push(depth);
          if (isTold) hues.push(...hue);
        }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      position.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 1));
  if (isTold) geometry.setAttribute('aHue', new THREE.Float32BufferAttribute(hues, 4));
  return geometry;
}

/**
 * The stuff of such water, for sheets that carry how deep they are (`aDeep`, metres), and where one has its own colour that too (`aHue`: linear, and `1 / (1 + clear)`). `createBasinMirror` lays a mirror of what stands about it on it.
 *
 * @param {object} [o]
 * @param {number} [o.color] sRGB. @param {number} [o.clear] @param {number} [o.wind] @param {number} [o.skyShare] As {@link BASIN_WATER}.
 * @param {number} [o.around] @param {number} [o.foam] @param {number} [o.dapple] As {@link BASIN_WATER}: the dark of trees and houses in it, broken by its waves, the froth under a jet, the sun's net on the floor.
 * @param {{ value: number }} [o.time] The clock, seconds.
 * @param {{ x: number, z: number, thick?: number }[]} [o.strikes=[]] Where something falls into it, for the rings; the first {@link BASIN_WATER} many.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createBasinWaterMaterial({
  color = BASIN_WATER.color,
  clear = BASIN_WATER.clear,
  wind = BASIN_WATER.wind,
  skyShare = BASIN_WATER.skyShare,
  around = BASIN_WATER.around,
  foam = BASIN_WATER.foam,
  dapple = BASIN_WATER.dapple,
  time = { value: 0 },
  strikes = [],
} = {}) {
  const rings = Array.from({ length: MOST_RINGS }, (_, i) => {
      const strike = strikes[i];
      return strike ? new THREE.Vector3(strike.x, strike.z, 0.4 + (strike.thick ?? 0.2)) : new THREE.Vector3();
    }),
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false }),
    uniforms = {
      uBasinTime: time,
      ...(skyShare !== 1 && { uBasinSky: { value: skyShare } }),
      uBasinWind: { value: wind },
      uBasinAround: { value: around },
      uBasinFoam: { value: foam },
      uBasinDapple: { value: dapple },
      uBasinClear: { value: clear },
      uRings: { value: rings },
      uRingCount: { value: Math.min(MOST_RINGS, strikes.length) },
      // what stands about it, where a mirror is laid on it (basin-mirror.js)
      uReflOn: { value: 0 },
      uRefl: { value: null },
      uReflM: { value: new THREE.Matrix4() },
      uReflPart: { value: new THREE.Vector4(0, 0, 1, 1) },
      uReflLevel: { value: 0 },
    };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aDeep; attribute vec4 aHue; varying float vDeep; varying vec4 vHue; varying vec3 vBasin;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvDeep = aDeep; vHue = aHue; vBasin = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    // A sky probe sees the whole sky even when the basin stands in a courtyard. Only attenuate its reflection, keeping the sun glints.
    if (skyShare !== 1)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBasinSky;')
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight -= (1.0 - uBasinSky) * reflectedLight.indirectSpecular;\n#include <opaque_fragment>',
        );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uBasinTime, uBasinWind, uBasinClear, uBasinAround, uBasinFoam, uBasinDapple; uniform vec3 uRings[${MOST_RINGS}]; uniform int uRingCount;
uniform float uReflOn, uReflLevel; uniform sampler2D uRefl; uniform mat4 uReflM; uniform vec4 uReflPart;
varying float vDeep; varying vec4 vHue; varying vec3 vBasin;
// the slope of the water: small waves from many sides, and the rings of what falls in
vec2 basinSlope(vec2 p) {
  vec2 slope = vec2(0.0); float pixel = length(fwidth(p)) + 1e-4;
  // gusts wander over it: here it is ruffled, there it lies smooth; and slow long waves, seen where the small ones no longer are
  float gust = 0.35 + 0.65 * smoothstep(-0.5, 0.9, sin(dot(p, vec2(0.31, 0.23)) - uBasinTime * 0.35 + 1.7 * sin(dot(p, vec2(-0.17, 0.29)) + uBasinTime * 0.13)));
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.9 + 0.8, k = 0.8 + float(i) * 0.75; vec2 way = vec2(cos(a), sin(a));
    slope += way * cos(dot(p, way) * k + sin(dot(p, way.yx) * k * 0.6 + float(i) * 2.0) * 1.3 - uBasinTime * sqrt(9.8 * k) * 0.4) * 0.016 * uBasinWind * gust;
  }
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 2.399 + 0.4, k = 5.0 + float(i) * 4.7; vec2 way = vec2(cos(a), sin(a));
    float seen = 1.0 - smoothstep(0.6, 2.4, k * pixel);
    slope += way * cos(dot(p, way) * k + sin(dot(p, way.yx) * k * 0.31 + float(i)) * 1.7 - uBasinTime * sqrt(9.8 * k) * 0.55) * 0.028 * uBasinWind * seen * gust;
  }
  for (int i = 0; i < ${MOST_RINGS}; i++) {
    if (i >= uRingCount) break;
    vec2 off = p - uRings[i].xy; float far = length(off) + 1e-3, run = max(0.0, far - 0.12), k = 21.0;
    slope += off / far * sin(far * k - uBasinTime * 12.0 + float(i) * 1.9) * 0.22 * uRings[i].z * exp(-run * 1.05) * (1.0 - smoothstep(0.6, 2.4, k * pixel));
  }
  return slope;
}
// the froth where jets fall in: it boils up in the middle and goes out in flecks
float basinFroth(vec2 p) {
  float froth = 0.0;
  for (int i = 0; i < ${MOST_RINGS}; i++) {
    if (i >= uRingCount) break;
    vec2 off = p - uRings[i].xy; float far = length(off), reach = 0.16 + 0.42 * uRings[i].z;
    if (far > reach * 2.6) continue;
    vec2 q = off + float(i) * 3.7;
    float flecks = sin(q.x * 23.0 + 2.1 * sin(q.y * 17.0 + uBasinTime * 3.0)) * sin(q.y * 26.0 + 1.9 * sin(q.x * 19.0 - uBasinTime * 2.3)) + 0.6 * sin(q.x * 51.0 + 1.7 * sin(q.y * 43.0 - uBasinTime * 4.1)) * sin(q.y * 57.0 + uBasinTime * 3.3);
    froth = max(froth, smoothstep(0.2, 0.85, exp(-far * far / (reach * reach)) * (0.8 + 0.6 * flecks)));
  }
  return froth;
}
// the net of light that waves gather on the floor: bright threads that wander, join and part
float basinNet(vec2 p) {
  vec2 q = mod(p * 1.9, 6.2831853) - 250.0, i = q; float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float t = uBasinTime * 0.45 * (1.0 - 3.5 / float(n + 1));
    i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(q.x / (sin(i.x + t) / 0.005), q.y / (cos(i.y + t) / 0.005)));
  }
  return pow(abs(1.17 - pow(c / 4.0, 1.4)), 8.0);
}
// how much of what is mirrored that way is trees and roofs, not sky: they stand unlike high all round
float basinRound(vec3 way) {
  float turn = atan(way.z, way.x), high = uBasinAround * (0.75 + 0.3 * sin(turn * 5.0 + 1.0) + 0.22 * sin(turn * 13.0 + 2.6 * sin(turn * 3.0)) + 0.1 * sin(turn * 47.0));
  return uBasinAround > 0.0 ? 1.0 - smoothstep(high - 0.02, high + 0.03, abs(way.y)) : 0.0;
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
if (vHue.a < 0.9995) diffuseColor.rgb = vHue.rgb;
vec2 basin = basinSlope(vBasin.xz);
vec3 basinUp = normalize(vec3(-basin.x, 1.0, -basin.y));
float basinWhite = uBasinFoam > 0.0 ? uBasinFoam * basinFroth(vBasin.xz) : 0.0;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.9), basinWhite); roughnessFactor = mix(roughnessFactor, 0.7, basinWhite);
normal = normalize((viewMatrix * vec4(basinUp, 0.0)).xyz);
// waves too small to be seen spread what is mirrored
roughnessFactor = mix(roughnessFactor, 0.2, uBasinWind * smoothstep(0.02, 0.35, length(fwidth(vBasin.xz))));`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `float basinSeen = abs(vBasin.y - uReflLevel) < 0.05 ? uReflOn * (1.0 - basinWhite) : 0.0;
outgoingLight *= mix(vec3(1.0), vec3(0.2, 0.23, 0.19), (1.0 - basinSeen) * (1.0 - basinWhite) * basinRound(reflect(normalize(vBasin - cameraPosition), basinUp)));
float basinGlance = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0);
float basinMirror = 0.02 + 0.98 * basinGlance, basinHides = 1.0 - exp2(-vDeep / (vHue.a < 0.9995 ? 1.0 / vHue.a - 1.0 : uBasinClear));
// what it throws back stands whole over it, what it is hides the floor by its depth alone
diffuseColor.a = clamp(max(basinMirror, basinHides) + max(outgoingLight.r, outgoingLight.b) * 0.12 + basinWhite, 0.0, 1.0);
if (basinSeen > 0.0) {
  // the trees, houses and people over it, drawn out and broken by its waves; the sun's own glints stay
  vec4 at = uReflM * vec4(vBasin, 1.0); float away = length(vViewPosition);
  vec2 spot = at.xy / at.w + basin * vec2(0.55, 0.9) / (1.0 + away * 0.05), edge = vec2(0.002);
  vec3 seen = min(texture2D(uRefl, clamp(spot, uReflPart.xy + edge, uReflPart.zw - edge)).rgb, vec3(6.0));
  vec3 body = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, glint = reflectedLight.directSpecular;
  float whole = 1.0 - (1.0 - basinHides) * (1.0 - basinMirror);
  vec3 shown = (body * basinHides * (1.0 - basinMirror) + seen * basinMirror + glint) / max(whole, 0.02);
  outgoingLight = mix(outgoingLight, shown, basinSeen); diffuseColor.a = mix(diffuseColor.a, clamp(whole + max(glint.r, glint.b) * 0.12, 0.0, 1.0), basinSeen);
}
if (uBasinDapple > 0.0) {
  // the sun's own light on it, none in a shadow; seen through the water, less the deeper and the flatter one looks
  vec3 sunlit = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.02));
  float net = basinNet(vBasin.xz + basin * 1.5) * (1.0 - smoothstep(0.03, 0.14, length(fwidth(vBasin.xz)))) + 0.12;
  outgoingLight += sunlit * vec3(0.8, 0.95, 0.9) * net * uBasinDapple * 0.4 * (1.0 - basinMirror) * (1.0 - 0.6 * basinHides) * (1.0 - basinWhite) / max(diffuseColor.a, 0.08);
}
#include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => (skyShare === 1 ? 'roamwright-basin-water-6' : 'roamwright-basin-water-sheltered-2');
  material.userData.uniforms = uniforms;
  return material;
}

/**
 * @param {object} o
 * @param {THREE.Object3D | null} [o.parent] What the meshes join.
 * @param {{ water: object | null, jets: object[] }[]} o.basins From `basinArea`.
 * @param {number} [o.color] @param {number} [o.clear] @param {number} [o.wind] @param {number} [o.skyShare] @param {number} [o.around] @param {number} [o.foam] @param {number} [o.dapple] As {@link BASIN_WATER}.
 * @param {THREE.Material} [o.material] The world's own water in place of this one's.
 * @param {{ value: number }} [o.time] A clock of the world's own, seconds.
 * @param {Partial<import('./thrown-drops.js').THROWN_DROPS>} [o.spray] The drops of the jets that say how many they have (`drops`), as `createThrownDrops` takes them: such a jet is white water that breaks and falls back, the others are whole.
 * @returns {{ mesh: THREE.Mesh | null, jets: THREE.Mesh[], strikes: object[], setJets: (on: boolean) => void, update: (seconds: number) => void, dispose: () => void }} `strikes`: where the jets
 *   fall in, for a sound there; `setJets` turns the fountain off and on.
 */
export function createBasinWater({
  parent = null,
  basins,
  color,
  clear,
  wind,
  skyShare,
  around,
  foam,
  dapple,
  material = null,
  time = { value: 0 },
  spray,
}) {
  const sheets = basins.map(({ water }) => water).filter(Boolean),
    thrown = basins.flatMap(({ jets }) => jets ?? []).map(jetThrown),
    [whole, broken] = [thrown.filter(({ drops }) => !drops), thrown.filter(({ drops }) => drops)],
    fountain = whole.length ? createWaterJets({ parent, jets: whole, time }) : null,
    drops = broken.length ? createThrownDrops({ parent, jets: broken, time, look: spray }) : null,
    jets = [...(fountain?.meshes ?? []), ...(drops ? [drops.mesh] : [])],
    strikes = [...(fountain?.strikes ?? []), ...waterJetArrays(broken).strikes],
    stuff = material ?? createBasinWaterMaterial({ color, clear, wind, skyShare, around, foam, dapple, time, strikes }),
    mesh = sheets.length
      ? new THREE.Mesh(sheetGeometry(sheets, { color: color ?? BASIN_WATER.color, clear: clear ?? BASIN_WATER.clear }), stuff)
      : null;
  if (mesh) {
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    parent?.add(mesh);
  }
  return {
    ...{ mesh, strikes, jets },
    setJets(on) {
      for (const jet of jets) jet.visible = on;
      const { uRingCount } = stuff.userData.uniforms ?? {};
      if (uRingCount) uRingCount.value = on ? Math.min(MOST_RINGS, strikes.length) : 0;
    },
    update(seconds) {
      time.value += seconds;
    },
    dispose() {
      fountain?.dispose();
      drops?.dispose();
      mesh?.removeFromParent();
      mesh?.geometry.dispose();
      if (!material) stuff.dispose();
    },
  };
}
