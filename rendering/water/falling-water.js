/**
 * Falling water: rivers' falls over their rock ({@link createWaterfalls}) and the sheets a fountain's bowls let down
 * ({@link createFallingWaterSheets}), in one material. Its marks are carried down by the water itself: each place knows how many
 * seconds ago its water left the lip, so they start close together, are drawn out as it gains speed, and never repeat.
 *
 * ```js
 * const falls = createWaterfalls({
 *   ...{ parent: scene, ground: (x, z) => (x < 0 ? 4 : 0) },
 *   rivers: [{ points: Array.from({ length: 20 }, (_, i) => [i - 10, 0]), levels: Array.from({ length: 20 }, (_, i) => (i < 10 ? 5 : 0.6)), width: 3 }],
 * });
 * ```
 *
 * @level part
 * @need a waterfall in a river, with its white water, wet rock and mist
 * @module
 */

import * as THREE from 'three';
import { fallReaches, waterfallArrays } from '../../geometry/land/waterfall.js';
import { GRAVITY } from '../../motion/physics/free-fall.js';

/** The look of falling water: linear tones, and the order its meshes are drawn in over a river's ribbon. */
export const FALLING_WATER_DEFAULTS = Object.freeze({
  /** White water in the light, and the unbroken sheet at the lip, seen into. */
  white: [0.68, 0.73, 0.75],
  glass: [0.085, 0.13, 0.14],
  /** How much of what lies behind the unbroken sheet it hides, 0 to 1. */
  glassOpacity: 0.62,
  /** How dark the wet rock is beside dry, 0 to 1. */
  wet: 0.72,
  /** How much of what lies behind it the thickest mist hides, 0 to 1. */
  mist: 0.32,
  renderOrder: 7,
});

// Depth is drawn this share nearer to the eye than it is, so the coarser rock of a far view does not stand out through the water.
const NEARER = 0.006;
const nearerGlsl = share =>
    `vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * ${1 - share}, 1.0); gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
  NEARER_GLSL = nearerGlsl(NEARER),
  SKIN_NEARER_GLSL = nearerGlsl(NEARER * 2); // the skin is drawn before the water, which its depth never hides

const NOISE_GLSL = /* glsl */ `
  float fallHash(vec2 cell) { vec3 p = fract(vec3(mod(cell, 1024.0).xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float fallNoise(vec2 at) {
    vec2 cell = floor(at), share = fract(at); share = share * share * (3.0 - 2.0 * share);
    return mix(mix(fallHash(cell), fallHash(cell + vec2(1.0, 0.0)), share.x), mix(fallHash(cell + vec2(0.0, 1.0)), fallHash(cell + 1.0), share.x), share.y);
  }
  // one size of mark, let go to its mean where it is finer than a pixel
  float fallMark(vec2 at, vec2 size, vec2 pixel) {
    vec2 cells = pixel * size;
    float seen = 1.0 - smoothstep(0.35, 1.0, max(cells.x, cells.y));
    return seen > 0.0 ? mix(0.5, fallNoise(at * size), seen) : 0.5;
  }
`;

/**
 * Create the material of falling water. A mesh of it has an attribute `aFall` of four numbers to a corner, as
 * {@link geometry/land/waterfall!waterfallArrays} gives them: metres across the water, seconds since it left the lip, how far it is
 * broken into white water (1 more on a veil of spray), and how whole it is there.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.time] - The clock it falls by, seconds.
 * @param {Partial<typeof FALLING_WATER_DEFAULTS>} [options.look] - Changes to {@link FALLING_WATER_DEFAULTS}.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createFallingWaterMaterial({ time = { value: 0 }, look = {} } = {}) {
  const { white, glass, glassOpacity } = { ...FALLING_WATER_DEFAULTS, ...look };
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uFall = time;
    shader.uniforms.uFallWhite = { value: new THREE.Color(...white) };
    shader.uniforms.uFallGlass = { value: new THREE.Vector4(...glass, glassOpacity) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFall;\nvarying vec4 vFall;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvFall = aFall;\n${NEARER_GLSL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vFall;\nuniform float uFall;\nuniform vec3 uFallWhite;\nuniform vec4 uFallGlass;\nfloat fallWhite;${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `/* glsl */
        {
          vec2 pixel = max(fwidth(vFall.xy), vec2(1e-5));
          float broken = min(vFall.z, 1.0), veil = clamp(vFall.z - 1.0, 0.0, 1.0) * step(1.0, vFall.z);
          vec2 at = vec2(vFall.x, vFall.y - uFall); // carried down with the water
          at.x += (fallMark(at + 31.0, vec2(0.45, 0.7), pixel) - 0.5) * 1.6 * broken;
          float curtains = fallMark(at + 57.0, vec2(0.17, 0.6), pixel); // the water comes over the lip by fits: still seen from far off
          float pulses = fallMark(at, vec2(0.42, 1.3), pixel);
          float ropes = fallMark(at + pulses * vec2(0.5, 0.0) + 7.0, vec2(1.5, 1.9), pixel);
          float strands = fallMark(at + ropes * vec2(0.25, 0.1) + 19.0, vec2(4.6, 3.1), pixel);
          float threads = fallMark(at + 43.0, vec2(13.0, 7.0), pixel);
          float body = smoothstep(0.27, 0.75, 0.3 * curtains + 0.22 * pulses + 0.22 * ropes + 0.16 * strands + 0.1 * threads);
          float opened = smoothstep(0.8, 3.6, vFall.y) * smoothstep(0.62, 0.3, curtains); // seconds on, air has come between the curtains
          // unbroken over the lip; then white where it is thickest first, and torn where it is thin and along its edges
          fallWhite = smoothstep(0.12, 0.88, broken + 0.75 * (body - 0.5));
          float torn = smoothstep(0.0, 0.42, body + vFall.w * (1.55 - 0.7 * opened) - 1.0);
          float whole = mix(uFallGlass.a * mix(0.3, 1.0, body) * smoothstep(0.0, 0.7, vFall.w), torn * mix(0.72, 1.0, body), fallWhite);
          vec3 tone = mix(uFallGlass.rgb, uFallWhite * mix(0.3, 1.0, smoothstep(0.05, 0.95, body)), fallWhite);
          if (vFall.z > 1.0) {
            float drift = smoothstep(0.34, 0.86, 0.55 * fallMark(at * vec2(1.0, 0.62) + 91.0, vec2(0.6, 1.1), pixel) + 0.3 * ropes + 0.15 * threads);
            whole = 0.42 * drift * vFall.w * veil;
            tone = uFallWhite;
            fallWhite = 1.0;
          }
          diffuseColor = vec4(tone, whole);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.34, 0.8, fallWhite); // ruffled all over: no part of it is a mirror to the sun',
      )
      .replace(
        '#include <normal_fragment_maps>',
        // drops throw the light about: broken water is lit from above and through, not as the flat side of a sheet
        '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz + 0.35 * normal), 0.65 * fallWhite));',
      )
      .replace(
        '#include <lights_fragment_end>',
        // the light inside white water has been from drop to drop and rock to rock: it keeps little of the sky's own blue
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722))), 0.78 * fallWhite);',
      );
  };
  material.customProgramCacheKey = () => 'falling-water';
  return material;
}

/**
 * The skin of wet rock under and beside a fall: it darkens what it lies on, unevenly, as water runs down rock, and only the threads
 * that run over it shine. A mesh of it has an attribute `aDamp`, 0 to 1, and `aPlace`, metres across the rock and down it.
 * @param {number} [wet] - How dark the rock is made, 0 to 1.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createWetRockMaterial(wet = FALLING_WATER_DEFAULTS.wet) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x0b0a09,
    roughness: 0.82,
    metalness: 0,
    transparent: true,
    opacity: wet,
    depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDamp;\nattribute vec2 aPlace;\nvarying vec3 vDamp;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvDamp = vec3(aDamp, aPlace);\n${SKIN_NEARER_GLSL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDamp;\nfloat wetRuns, wetGrain;${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `/* glsl */
        #include <color_fragment>
        {
          vec2 at = vDamp.yz, pixel = max(fwidth(at), vec2(1e-5));
          float sheets = fallMark(at + 11.0, vec2(0.8, 0.09), pixel);
          at.x += (fallMark(at + 23.0, vec2(1.3, 0.7), pixel) - 0.5) * 0.5; // it finds its way round what stands out
          float trickles = fallMark(at + 37.0, vec2(4.4, 0.4), pixel);
          float threads = fallMark(at + 53.0, vec2(15.0, 1.6), pixel);
          wetGrain = fallMark(at + 71.0, vec2(31.0, 27.0), pixel);
          float soaked = 0.4 * sheets + 0.3 * trickles + 0.18 * threads + 0.12 * wetGrain - 0.5;
          // soaked through at the water, and in runs and drips where the spray gives out; its hollows darker than what stands out
          diffuseColor.a *= clamp(vDamp.x + 2.2 * soaked * vDamp.x * (1.25 - vDamp.x), 0.0, 1.0);
          wetRuns = smoothstep(0.5, 0.78, 0.45 * trickles + 0.55 * threads) * smoothstep(0.45, 0.9, vDamp.x);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.36, wetRuns);',
      )
      // it lies a hand off the rock: seen along the rock it would show as a film against what is behind
      .replace(
        '#include <normal_fragment_maps>',
        `/* glsl */
        #include <normal_fragment_maps>
        diffuseColor.a *= smoothstep(0.06, 0.32, abs(dot(normal, normalize(vViewPosition))));
        normal = normalize(normal + 0.5 * wetRuns * vec3(wetGrain - 0.5, 0.5 - wetGrain, 0.0));`,
      )
      // the sky's sheen spread evenly over all of it would be a grey film over the rock's own grain: it lies on what runs, alone
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.directSpecular *= wetRuns;\nreflectedLight.indirectSpecular *= wetRuns;',
      );
  };
  material.customProgramCacheKey = () => 'wet-rock-skin';
  return material;
}

/**
 * The mist that hangs where water strikes: soft puffs that rise, spread and drift off, moved by the graphics card alone. A mesh of
 * it has a corner of a square at each `position` (-1 to 1), the puff's place `aAt` and its `aPuff` (its size in metres, its force,
 * and two numbers of its own), as {@link createWaterfalls} makes them.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.time] - The clock, seconds.
 * @param {number} [options.mist] - How much of what lies behind it the thickest mist hides, 0 to 1.
 * @returns {THREE.MeshLambertMaterial}
 */
export function createFallMistMaterial({ time = { value: 0 }, mist = FALLING_WATER_DEFAULTS.mist } = {}) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: mist, depthWrite: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.uFall = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aAt;\nattribute vec4 aPuff;\nuniform float uFall;\nvarying vec2 vPuff;\nvarying vec2 vOwn;',
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace(
        '#include <begin_vertex>',
        `/* glsl */
        float puffLife = 3.5 + 2.0 * aPuff.w + 0.35 * aPuff.x;
        float puffAge = uFall / puffLife + aPuff.z * 7.0, puffTurn = floor(puffAge);
        puffAge = fract(puffAge);
        float puffWay = 6.2832 * fract(aPuff.w * 5.3 + puffTurn * 0.618);
        vec3 transformed = aAt + aPuff.x * vec3(cos(puffWay) * 0.9 * puffAge, 0.15 + (0.5 + aPuff.w) * sqrt(puffAge), sin(puffWay) * 0.9 * puffAge);
        float puffSize = aPuff.x * mix(0.45, 1.5, sqrt(puffAge));`,
      )
      .replace(
        '#include <project_vertex>',
        `/* glsl */
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        float puffNear = smoothstep(0.6, 2.2, -mvPosition.z / puffSize); // none is flown into as a wall
        mvPosition.xy += position.xy * puffSize;
        gl_Position = projectionMatrix * mvPosition;
        vPuff = position.xy;
        vOwn = vec2(aPuff.w * 40.0 + puffTurn, aPuff.y * puffNear * smoothstep(0.0, 0.18, puffAge) * pow(1.0 - puffAge, 1.4));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPuff;\nvarying vec2 vOwn;${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `/* glsl */
        float puffSoft = 1.0 - smoothstep(0.1, 1.0, length(vPuff));
        diffuseColor.a *= vOwn.y * puffSoft * smoothstep(0.15, 0.8, puffSoft * 0.5 + 0.7 * fallNoise(vPuff * 1.9 + vOwn.x * 3.7) * fallNoise(vPuff * 4.3 + vOwn.x * 7.1 + 5.0) + 0.1);`,
      );
  };
  material.customProgramCacheKey = () => 'fall-mist';
  return material;
}

const attribute = (geometry, name, array, size) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size));

// A geometry of plain arrays: its corners, one attribute more, and its triangles.
function sheet(position, name, own, size, index) {
  const geometry = new THREE.BufferGeometry();
  attribute(geometry, 'position', position, 3);
  attribute(geometry, name, own, size);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The squares the mist's puffs are drawn on ({@link createFallMistMaterial}), each corner knowing its puff.
 * @param {{ at: Float32Array, puff: Float32Array }} puffs - Where each is, and its size, its force (0 to 1) and two numbers of its own (0 to 1).
 * @returns {THREE.BufferGeometry}
 */
export function fallMistGeometry({ at, puff }) {
  const count = at.length / 3,
    corners = new Float32Array(count * 12),
    places = new Float32Array(count * 12),
    own = new Float32Array(count * 16),
    index = new Uint16Array(count * 6),
    sphere = new THREE.Box3(),
    point = new THREE.Vector3();
  let widest = 0;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) {
      corners.set([k % 2 ? 1 : -1, k > 1 ? 1 : -1, 0], (i * 4 + k) * 3);
      places.set(at.subarray(i * 3, i * 3 + 3), (i * 4 + k) * 3);
      own.set(puff.subarray(i * 4, i * 4 + 4), (i * 4 + k) * 4);
    }
    index.set(
      [0, 1, 2, 2, 1, 3].map(k => i * 4 + k),
      i * 6,
    );
    sphere.expandByPoint(point.fromArray(at, i * 3));
    widest = Math.max(widest, puff[i * 4]);
  }
  const geometry = new THREE.BufferGeometry();
  attribute(geometry, 'position', corners, 3);
  attribute(geometry, 'aAt', places, 3);
  attribute(geometry, 'aPuff', own, 4);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingSphere = sphere.expandByScalar(widest * 3).getBoundingSphere(new THREE.Sphere());
  return geometry;
}

// Lists of numbers one after another, and the triangles of each counted on from the corners before it.
function joined(lists) {
  const all = new Float32Array(lists.reduce((sum, list) => sum + list.length, 0));
  let at = 0;
  for (const list of lists) {
    all.set(list, at);
    at += list.length;
  }
  return all;
}
function joinedIndex(parts) {
  const corners = parts.reduce((sum, { position }) => sum + position.length / 3, 0),
    all = new (corners > 65535 ? Uint32Array : Uint16Array)(parts.reduce((sum, { index }) => sum + index.length, 0));
  let at = 0,
    before = 0;
  for (const { position, index } of parts) {
    for (let k = 0; k < index.length; k++) all[at + k] = index[k] + before;
    at += index.length;
    before += position.length / 3;
  }
  return all;
}

/**
 * The falls of rivers that lie together: each reach where the water of one leaves its bed ({@link geometry/land/waterfall!fallReaches})
 * as a sheet that breaks into white water, its veil of spray, the wet rock beside it and the mist under it. All of them are drawn
 * as one mesh of each kind, so give together what is seen together, as the springs of one wall. A river's own ribbon is left out
 * at its falls (`falls` of {@link geometry/land/stream!streamGeometry}).
 *
 * @param {object} options
 * @param {THREE.Object3D | null} options.parent - What the meshes join.
 * @param {{ points: ArrayLike<number>[], levels: ArrayLike<number>, width: number, seed?: number }[]} options.rivers - Of each its
 *   line from source to mouth, `[x, z]`, its water's level at each point, its width in metres, and a number of its own, or its falls
 *   are as another's.
 * @param {(x: number, z: number) => number} options.ground - The rock's height at a place, as it is drawn.
 * @param {FallMaterials} [options.materials] - What they are drawn with ({@link createFallMaterials}).
 * @param {number} [options.renderOrder] - The water's; its wet rock is drawn just before the river's ribbon, its mist after it.
 * @param {number} [options.layer=0] - The layer they are on: one a mirror leaves out spares it them.
 * @param {(x: number, z: number, channel: number) => number} [options.noise] - Seeded value noise, 0 to 1.
 * @param {Partial<import('../../geometry/land/waterfall.js').WATERFALL_SHAPE>} [options.shape] - Changes to the falls' shape.
 * @returns {{ reaches: import('../../geometry/land/waterfall.js').FallReach[][], meshes: THREE.Mesh[], stones: number[], dispose: () => void }}
 *   `reaches`: the falls of each river; `stones`: the boulders of all, as rows for {@link rendering/water/stream-banks!meshStreamBanks}.
 */
export function createWaterfalls({
  parent,
  rivers,
  ground,
  materials = createFallMaterials(),
  renderOrder = FALLING_WATER_DEFAULTS.renderOrder,
  layer = 0,
  noise,
  shape,
}) {
  const reaches = rivers.map(({ points, levels }) => fallReaches(points, levels, shape)),
    falls = rivers.flatMap(({ points, levels, width, seed = 0 }, r) =>
      reaches[r].map((reach, i) => waterfallArrays({ points, levels, reach, width, ground, seed: seed + i * 13, noise, shape })),
    ),
    meshes = [];
  const add = (geometry, material, order) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.layers.set(layer);
    meshes.push(mesh);
    if (parent) parent.add(mesh);
  };
  if (falls.length) {
    const wet = falls.map(fall => fall.wet),
      water = falls.map(fall => fall.water),
      mist = falls.map(fall => fall.mist),
      all = (parts, name) => joined(parts.map(part => part[name]));
    const skin = sheet(all(wet, 'position'), 'aDamp', all(wet, 'damp'), 1, joinedIndex(wet));
    attribute(skin, 'aPlace', all(wet, 'place'), 2);
    add(skin, materials.wet, renderOrder - 3);
    add(sheet(all(water, 'position'), 'aFall', all(water, 'fall'), 4, joinedIndex(water)), materials.water, renderOrder);
    add(fallMistGeometry({ at: all(mist, 'at'), puff: all(mist, 'puff') }), materials.mist, renderOrder + 1);
  }
  return {
    reaches,
    meshes,
    stones: falls.flatMap(fall => fall.stones),
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
    },
  };
}

/**
 * @typedef {object} FallMaterials
 * @property {THREE.Material} water - The falling water and its veil.
 * @property {THREE.Material} wet - The wet rock.
 * @property {THREE.Material} mist - The mist.
 */

/**
 * The materials of a land's falls, sharing one clock.
 * @param {object} [options]
 * @param {{ value: number }} [options.time] - The clock, seconds.
 * @param {Partial<typeof FALLING_WATER_DEFAULTS>} [options.look] - Changes to {@link FALLING_WATER_DEFAULTS}.
 * @returns {FallMaterials}
 */
export function createFallMaterials({ time = { value: 0 }, look = {} } = {}) {
  const { wet, mist } = { ...FALLING_WATER_DEFAULTS, ...look };
  return {
    water: createFallingWaterMaterial({ time, look }),
    wet: createWetRockMaterial(wet),
    mist: createFallMistMaterial({ time, mist }),
  };
}

/**
 * Assemble the falling sheets of a fountain and the foam where they land, in one {@link createFallingWaterMaterial}: round sheets
 * let down from the rims of its bowls and flat rings of foam.
 *
 * @param {THREE.Object3D | null} parent - What the meshes join.
 * @param {object} options
 * @param {{ x: number, y?: number, z: number }} [options.origin={ x: 0, y: 0, z: 0 }] - Where it stands, metres.
 * @param {Array<{ topRadius: number, bottomRadius: number, height: number, y: number, segments?: number }>} [options.cylinders=[]] - The sheets; `y` is the middle of each.
 * @param {Array<{ innerRadius: number, outerRadius: number, y: number, segments?: number }>} [options.rings=[]] - The foam.
 * @param {number} [options.renderOrder=FALLING_WATER_DEFAULTS.renderOrder] - The meshes' order.
 * @param {Partial<typeof FALLING_WATER_DEFAULTS>} [options.look] - Changes to {@link FALLING_WATER_DEFAULTS}.
 * @returns {{ meshes: THREE.Mesh[], material: THREE.MeshStandardMaterial, setTime: (t: number) => void, dispose: () => void }}
 */
export function createFallingWaterSheets(
  parent,
  { origin = { x: 0, y: 0, z: 0 }, cylinders = [], rings = [], renderOrder = FALLING_WATER_DEFAULTS.renderOrder, look } = {},
) {
  const time = { value: 0 },
    material = createFallingWaterMaterial({ time, look });
  // a bowl's sheet is a few centimetres of water: its marks are as much smaller than a river's as it is
  const marked = (geometry, at) => {
    const { position } = geometry.attributes,
      fall = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++)
      fall.set(at(position.getX(i), position.getY(i), position.getZ(i), geometry.attributes.uv.getX(i)), i * 4);
    attribute(geometry, 'aFall', fall, 4);
    return geometry;
  };
  const FINER = 5;
  const geometries = [
    ...cylinders.map(({ topRadius, bottomRadius, height, y, segments = 32 }) =>
      marked(new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments, 6, true), (_x, up, _z, round) => {
        const fallen = Math.max(0, height / 2 - up);
        return [
          round * Math.round(topRadius * 2 * Math.PI * FINER),
          2.2 * Math.sqrt((2 * fallen) / GRAVITY),
          0.12 + (0.5 * fallen) / height,
          0.62,
        ];
      }).translate(0, y, 0),
    ),
    ...rings.map(({ innerRadius, outerRadius, y, segments = 32 }) =>
      marked(new THREE.RingGeometry(innerRadius, outerRadius, segments, 3), (x, z) => {
        const out = (Math.hypot(x, z) - innerRadius) / (outerRadius - innerRadius);
        return [Math.atan2(z, x) * innerRadius * FINER, out * 1.2, 1, 0.62 * Math.sin(Math.PI * Math.min(1, out + 0.25)) ** 0.5];
      })
        .rotateX(-Math.PI / 2)
        .translate(0, y, 0),
    ),
  ];
  const meshes = geometries.map(geometry => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(origin.x, origin.y ?? 0, origin.z);
    mesh.renderOrder = renderOrder;
    if (parent) parent.add(mesh);
    return mesh;
  });
  return {
    meshes,
    material,
    setTime: t => {
      time.value = t;
    },
    dispose() {
      for (const mesh of meshes) mesh.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      material.dispose();
    },
  };
}
