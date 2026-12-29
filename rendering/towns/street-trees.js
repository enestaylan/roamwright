/**
 * The trees in the pavements and gardens of a town of today, grown by the kit's own rule (`geometry/plants/tree-grow.js`): planes pruned high over the walk
 * with mottled bark, tall weedy ones with long feathered leaves, light locusts, small round ones, cypresses. No two are of one green, and the sun comes through their leaves.
 *
 * ```js
 * const { fittings } = planQuarter({ seed: 7 }),
 *   trees = createStreetTrees({ trees: fittings.trees, group: scene, uniforms: cityUniforms(), seed: 7 });
 * trees.update(camera.position); // each frame
 * ```
 *
 * @level place
 * @need the trees along the pavements of a town of today, or a few unlike trees in its gardens
 * @module
 */

import * as THREE from 'three';
import { lampSpillRead } from '../light/lamp-light.js';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { BARKS } from '../../geometry/plants/bark-atlas.js';
import { CYPRESS, OAK } from '../../geometry/plants/tree-species.js';
import { createHash } from '../../math/numbers/random.js';
import { growTree } from '../../geometry/plants/tree-grow.js';
import { instancedTwin } from '../../geometry/builder/instances.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { depthFirstMesh } from '../materials/depth-first.js';
import { leafCardCutout } from '../materials/leaf-card-texture.js';
import { reachOf } from '../materials/material-lod.js';
import { barkTexture } from '../materials/plant-textures.js';
import { createShadeTrees } from '../plants/plant-shade-trees.js';

const PASSING = Object.freeze({ from: 52, to: 70 }); // of `passing`
const LEAVES_DEEP = 45; // metres from the eye to which the depth of a tree in full is drawn before its colour: its crown fills the picture there
const NEAR_CELL = 30; // metres a side of the squares in which the trees in full are drawn
const BARE_POLE = 7; // `BARKS.bare`: a last shoot, too thin to show its bark

/** A tree of the pavements as `growTree` takes a species: its lowest boughs pruned over the heads of those who pass. */
export const STREET_PLANE = Object.freeze({
  ...OAK,
  bole: { height: 5.2, clear: 3.3, lean: 0.22, wander: 0.07 },
  crown: { foot: 4.3, top: 10.6, reach: 2.7, lobes: 17, size: [0.95, 1.5], flat: 0.95, profile: [0.7, 1.05, 1, 0.75, 0.2], light: 2100 },
  shoots: { ...OAK.shoots, rise: 0.14, wander: 0.24, most: 3000 },
  wood: {
    girth: 0.17,
    exponent: 2.15,
    roots: 5,
    flare: 0.35,
    colour: 0x7f7868,
    bark: BARKS.scaled,
    moss: 0.12,
    stubs: 1,
    round: 12,
    least: 0.01,
  },
  leaf: { ...OAK.leaf, tile: 'broad', card: 0.66, shade: 0.34, greens: [0x5a7038, 0x71813a, 0x48602f, 0x7e8c46, 0x5f713c, 0x87914a] },
  far: { tile: 'broadBough', card: 1.25, each: 2, cell: 0.8 },
});

const leafOf = (tile, card, greens, more) => ({ ...STREET_PLANE.leaf, ...more, tile, card, greens }),
  SMOOTH = { ...STREET_PLANE.wood, bark: BARKS.furrowed, moss: 0.06 };

/**
 * The kinds of tree there are, by the name a tree's row gives as its `species`: each a species as `growTree` takes it, and the forms its trees are dealt from, `{}` for the species as it is. A
 * caller may give his own as `kinds`.
 * @type {Readonly<Record<string, { species: object, forms: readonly object[] }>>}
 */
export const STREET_TREES = Object.freeze({
  plane: {
    species: STREET_PLANE,
    forms: [
      {},
      { crown: { ...STREET_PLANE.crown, top: 11.8, reach: 2.4, lobes: 18 } },
      { crown: { ...STREET_PLANE.crown, foot: 4, top: 9.4, reach: 3, lobes: 16 } },
      { crown: { ...STREET_PLANE.crown, foot: 3.9, top: 8.2, reach: 1.9, lobes: 12 }, wood: { ...STREET_PLANE.wood, girth: 0.11 } },
    ],
  },
  // of waste ground and old walls: tall and loose, its leaves long feathers in tufts at the ends of few boughs
  heaven: {
    species: {
      ...STREET_PLANE,
      bole: { height: 7.4, clear: 4.6, lean: 0.7, wander: 0.12 },
      crown: {
        ...STREET_PLANE.crown,
        foot: 6.2,
        top: 12.4,
        reach: 3.3,
        lobes: 13,
        size: [1, 1.6],
        profile: [0.6, 0.95, 1.1, 0.85, 0.35],
        light: 1500,
      },
      shoots: { ...STREET_PLANE.shoots, most: 2200 },
      wood: { ...SMOOTH, colour: 0x8d8678, girth: 0.2 },
      leaf: leafOf('feather', 0.95, [0x6d8438, 0x5b7632, 0x82943f, 0x4f6a30, 0x93984a], { hang: 0.3 }),
      far: { tile: 'featherBough', card: 1.7, each: 2, cell: 1 },
    },
    forms: [{}, { crown: { ...STREET_PLANE.crown, foot: 5.4, top: 10.6, reach: 2.7, lobes: 11, light: 1400 } }],
  },
  // light and airy, its small leaves yellow-green
  locust: {
    species: {
      ...STREET_PLANE,
      bole: { height: 3.6, clear: 2.5, lean: 0.55, wander: 0.13 },
      crown: { ...STREET_PLANE.crown, foot: 3.3, top: 8.4, reach: 2.5, lobes: 14, size: [0.8, 1.3], light: 1500 },
      wood: { ...SMOOTH, colour: 0x6f6353 },
      leaf: leafOf('feather', 0.6, [0x8a9c3e, 0x7b9038, 0x9dab4c, 0x6c8434, 0xa9ad55], { hang: 0.16 }),
      far: { tile: 'featherBough', card: 1.3, each: 2, cell: 0.8 },
    },
    forms: [{}, { crown: { ...STREET_PLANE.crown, foot: 3, top: 7.2, reach: 2.9, lobes: 13, light: 1500 } }],
  },
  // small and close, dark, of a garden's edge
  small: {
    species: {
      ...STREET_PLANE,
      bole: { height: 1.9, clear: 1.5, lean: 0.25, wander: 0.09 },
      crown: { foot: 1.9, top: 4.9, reach: 1.5, lobes: 13, size: [0.65, 1], flat: 0.95, profile: [0.85, 1.1, 1, 0.7, 0.2], light: 1700 },
      shoots: { ...STREET_PLANE.shoots, step: 0.18, most: 2200 },
      wood: { ...SMOOTH, colour: 0x5f554a, girth: 0.09 },
      leaf: leafOf('round', 0.44, [0x3f5c2c, 0x4b6a30, 0x35502a, 0x5b7538, 0x466434]),
      far: { tile: 'roundBough', card: 1, each: 2, cell: 0.6 },
    },
    forms: [
      {},
      { crown: { foot: 1.8, top: 4.1, reach: 1.7, lobes: 12, size: [0.65, 1], flat: 0.85, profile: [1, 1.1, 0.9, 0.3], light: 1600 } },
    ],
  },
  cypress: { species: CYPRESS, forms: [{}] },
});

/**
 * Grows the forms the trees of a kind are dealt from.
 *
 * @param {{ species: object, forms: readonly object[] }} kind One of {@link STREET_TREES}.
 * @param {number} [seed=0] The same seed grows the same trees.
 * @returns {Array<{ near: THREE.BufferGeometry, far: THREE.BufferGeometry, distant: THREE.BufferGeometry }>} Each form in full and for the
 *   distance, as the `models` of `createShadeTrees` (plant-shade-trees.js) take them, and as a mirror shows it from afar.
 */
function growStreetTrees({ species, forms }, seed = 0) {
  return forms.map((form, i) => {
    const { near, far, distant } = growTree({ ...species, ...form }, seed + 811 + i * 4099, { distant: true });
    return { near: partsGeometry(near), far: partsGeometry(far), distant: partsGeometry(distant) };
  });
}

// A plane sheds its bark in thin plates: under a fallen one the wood is paler, and it darkens and thickens with the years. The plates are
// the cells round points thrown over the bole, their outlines bent; they are counted so that they meet themselves round it.
const PLATES = /* glsl */ `
vec2 plateHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// how old the bark is there, 0 just bared to 1, one plate passing into the next within a finger's breadth
float barkAge(vec2 at, float bend) {
  const vec2 COUNT = vec2(6.0, 3.6); // plates to a square of bark
  vec2 q = at * COUNT + vec2(0.34 * sin(at.y * 13.0 + 4.0 * sin(at.x * 6.2832)), 0.26 * sin(at.x * 12.5664 + 3.0 * sin(at.y * 7.0))) + bend, cell = floor(q), f = q - cell;
  float first = 9.0, second = 9.0, age = 0.0, other = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 near = vec2(float(i), float(j)), key = cell + near, point = plateHash(vec2(mod(key.x, COUNT.x), key.y)), away = near + point - f;
    float far = dot(away, away), years = fract(point.x * 7.3 + point.y * 3.1);
    if (far < first) { second = first; other = age; first = far; age = years; } else if (far < second) { second = far; other = years; }
  }
  return mix(age, other, 0.5 * (1.0 - smoothstep(0.0, 0.16, sqrt(second) - sqrt(first))));
}
`;
const plates = /* glsl */ `
        float barkKind = floor(vBark.z), barkStands = 0.0;
        if (barkKind > 0.5 && barkKind < ${BARE_POLE}.0) {
          vec2 grain = texture(uBark, vec3(vBark.xy * 2.0, barkKind - 1.0)).rg;
          float age = barkAge(vBark.xy, 0.5 * (grain.r - 0.5)), small_ = barkAge(vBark.xy * vec2(2.0, 2.0) + 0.37, 0.4 * (grain.g - 0.5));
          age = clamp(mix(age, small_, 0.32), 0.0, 1.0);
          // cream where it is new, then buff, then grey with a little green: all of them near one another
          vec3 hue = mix(mix(vec3(1.4, 1.31, 1.07), vec3(1.2, 1.12, 0.92), smoothstep(0.08, 0.4, age)), vec3(0.97, 0.93, 0.8), smoothstep(0.35, 0.8, age));
          diffuseColor.rgb *= hue * mix(1.0, grain.g * 1.55, 0.12 + 0.22 * age) * (1.0 - 0.4 * uWet);
          barkStands = 0.0035 * age + 0.0012 * grain.r * (0.3 + age); // metres
        }`;
// The plates' edges catch the light: the height above, met by the light as metres and not as pixels, till they are too far to tell.
const platesLie = /* glsl */ `#include <normal_fragment_maps>
        {
          float close = 1.0 - smoothstep(9.0, 22.0, length(vViewPosition));
          if (close > 0.0 && barkKind > 0.5 && barkKind < ${BARE_POLE}.0) {
            vec3 across = dFdx(vViewPosition), up = dFdy(vViewPosition), r1 = cross(up, normal), r2 = cross(normal, across); float det = dot(across, r1);
            vec3 lie = abs(det) * normal - close * sign(det) * (dFdx(barkStands) * r1 + dFdy(barkStands) * r2); float long_ = dot(lie, lie);
            if (long_ > 1e-20) normal = lie * inversesqrt(long_);
          }
        }`;

/**
 * The material of the street trees: leaves cut from the leaf cards, light through them, and flaking bark.
 *
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} uniforms What the town's surfaces share: the rain (`uWet`), the lamps
 *   (`uNight`, `uLampMap`, `uLampRect`, `uLampColour`), the colours of what else shines on the ground (`uGlowColours`), and how much of that light the
 *   street throws back up into the crowns (`uSpill`).
 * @returns {THREE.MeshStandardMaterial} For the geometries of `growStreetTrees`.
 */
export function createStreetTreeMaterial({ uWet, uNight, uLampMap, uLampRect, uLampColour, uGlowColours, uSpill }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uBark = { value: barkTexture() };
    Object.assign(shader.uniforms, { uWet, uNight, uLampMap, uLampRect, uLampColour, uGlowColours, uSpill });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\ninvariant gl_Position; attribute vec3 aBark; varying vec3 vBark, vStands;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = aBark;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvStands = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vBark, vStands; uniform mediump sampler2DArray uBark; uniform sampler2D uLampMap; uniform vec4 uLampRect; uniform vec3 uLampColour; uniform mat3 uGlowColours; uniform float uWet, uNight;
${lampSpillRead}${PLATES}`,
      )
      .replace('#include <map_fragment>', '#include <map_fragment>' + plates)
      .replace('#include <normal_fragment_maps>', platesLie)
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        reflectedLight.directDiffuse += diffuseColor.rgb * uLampColour * uNight * 0.09 * texture2D(uLampMap, (vStands.xz - uLampRect.xy) * uLampRect.zw).r * exp(-pow((vStands.y - 6.0) * 0.2, 2.0));
        if (uNight > 0.0) reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * uNight * lampSpillAt(vStands, 0.0, vec3(0.0));
        // under a crown the light has come through leaves and off the road, not from a blue sky
        if (vCard.z > 0.5) { reflectedLight.indirectDiffuse *= vec3(1.55, 1.42, 0.86); reflectedLight.indirectSpecular *= 0.35; }
        #if NUM_DIR_LIGHTS > 0
          // the sun comes through a leaf, yellower than it left: on the side turned from it, and most where one looks up at it. \`directLight\` is the last
          // light met, the sun, already in the shadow of the leaves before it.
          if (vCard.z > 0.5) {
            float behind = clamp(0.35 - dot(normal, directLight.direction), 0.0, 1.0), against = pow(max(0.0, dot(directLight.direction, -normalize(vViewPosition))), 3.0);
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.3, 1.28, 0.4) * RECIPROCAL_PI * directLight.color * (0.6 * behind + 1.1 * against);
          }
        #endif`,
      );
  };
  material.customProgramCacheKey = () => 'street-tree';
  return leafCardCutout(material);
}

/**
 * Plants the trees of a town's pavements.
 *
 * @param {object} o
 * @param {readonly { x: number, y: number, z: number, pick: number, species?: string }[]} o.trees Where they stand, metres; `pick`, 0 to 1, deals out how
 *   large each is (`planQuarter(...).fittings.trees`); `species`, one of `kinds`, a plane if not given.
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms What the town's surfaces share.
 * @param {number} [o.seed=0] The same seed grows the same trees.
 * @param {typeof STREET_TREES} [o.kinds=STREET_TREES] The kinds there are.
 * @param {{ from: number, to: number }} [o.passing={ from: 52, to: 70 }] Metres from the eye over which a tree in full passes into its plain
 *   form, leaf by leaf.
 * @returns {{ update: (eye: THREE.Vector3) => void }} `update`, once a frame: draws those near the eye in full and the rest lightly.
 */
export function createStreetTrees({ trees, group, uniforms, seed = 0, kinds = STREET_TREES, passing: over = PASSING }) {
  const stands = Object.entries(Object.groupBy(trees, ({ species = 'plane' }) => species)).map(([kind, those]) => {
      if (!kinds[kind]) throw new RangeError(`There is no tree "${kind}" for a street. There are ${Object.keys(kinds).join(', ')}.`);
      return { models: growStreetTrees(kinds[kind], seed), planted: those.map(({ x, y, z, pick }) => [x, z, 0.74 + pick * 0.36, y]) };
    }),
    own = createHash(seed + 4021),
    material = createStreetTreeMaterial(uniforms),
    halfway = { value: (over.from + over.to) / 2 };
  // Each tree has a green of its own, from a yellow one that wants water to a deep blue one.
  function leafTint(x, z, tone, out) {
    const light = 0.76 + 0.3 * tone,
      warm = own(Math.round(x * 10), Math.round(z * 10)) - 0.45;
    [out[0], out[1], out[2]] = [light * (1 + 0.42 * warm), light, light * (1 - 0.5 * warm)];
  }
  // Plants all trees in one of their forms, in squares of its own size: `keep` says which of a square's two meshes that is.
  const plant = (beyond, cellSize, keep) => {
    const cells = [],
      passing = reachOf(material, halfway, beyond, over.to - over.from, true),
      { buildShadeTrees } = createShadeTrees({
        ground: () => 0,
        group,
        cellSize,
        material: () => passing,
        standColourDrift: leafTint,
        addCell(cell) {
          const { kept, other } = keep(cell);
          kept.visible = true;
          group.remove(other);
          cells.push({ kept, other, x: cell.cx, z: cell.cz, radius: cell.r });
        },
      });
    for (const { models, planted } of stands) buildShadeTrees(planted, [{ upTo: 9, scale: 1, models }]);
    return cells;
  };
  const full = plant(false, NEAR_CELL, ({ mesh, lo }) => ({ kept: mesh, other: lo })),
    plain = plant(true, undefined, ({ mesh, lo }) => ({ kept: lo, other: mesh }));
  // The plain form also stands in for a tree in full where that is not worth its leaves: in a mirror, whose picture is small and blurred,
  // while the tree is near; in the sun's shadow map while it is not, for then the tree in full is not drawn at all.
  for (const cell of full) {
    const { kept, other } = cell;
    kept.layers.set(RENDER_LAYERS.unmirrored);
    group.add((cell.first = depthFirstMesh(kept)));
    other.visible = other.castShadow = true;
    other.receiveShadow = true;
    group.add(other);
  }
  // Farther off a mirror has a plainer form still: there a crown is a few pixels of the wet ground, drawn out by its film.
  for (const cell of plain) {
    const { kept } = cell;
    kept.layers.set(RENDER_LAYERS.unmirrored);
    cell.mirrored = instancedTwin(
      stands.flatMap(({ models }) => models).find(({ far }) => far === kept.geometry).distant,
      kept.material,
      kept,
    );
    cell.mirrored.layers.set(RENDER_LAYERS.mirrorOnly);
    cell.mirrored.receiveShadow = true;
    cell.mirrored.matrixAutoUpdate = false;
    group.add(cell.mirrored);
  }
  return {
    update(eye) {
      for (const { kept, first, other, x, z, radius } of full) {
        const away = Math.hypot(x - eye.x, z - eye.z, eye.y) - radius;
        kept.visible = away < PASSING.to;
        first.visible = away < LEAVES_DEEP;
        other.layers.set(kept.visible ? RENDER_LAYERS.mirrorOnly : RENDER_LAYERS.shadowOnly);
      }
      for (const { kept, mirrored, x, z, radius } of plain)
        kept.visible = mirrored.visible = Math.hypot(Math.hypot(x - eye.x, z - eye.z) + radius, eye.y) > PASSING.from;
    },
  };
}
