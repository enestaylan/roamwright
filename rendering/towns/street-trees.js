/**
 * The trees in the pavements of a town of today: slender, pruned high over the walk, with mottled bark, grown by the kit's own rule
 * (`geometry/plants/tree-grow.js`).
 *
 * ```js
 * const { fittings } = planQuarter({ seed: 7 }),
 *   trees = createStreetTrees({ trees: fittings.trees, group: scene, uniforms: cityUniforms(), seed: 7 });
 * trees.update(camera.position); // each frame
 * ```
 *
 * @level place
 * @need the trees along the pavements of a town of today
 * @module
 */

import * as THREE from 'three';
import { crownsOf } from '../../motion/solids/crowns.js';
import { lampSpillRead } from '../light/lamp-light.js';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { BARKS } from '../../geometry/plants/bark-atlas.js';
import { OAK } from '../../geometry/plants/tree-species.js';
import { growTree } from '../../geometry/plants/tree-grow.js';
import { instancedTwin } from '../../geometry/builder/instances.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { depthFirstMesh } from '../materials/depth-first.js';
import { leafCardCutout } from '../materials/leaf-card-texture.js';
import { reachOf } from '../materials/material-lod.js';
import { barkTexture } from '../materials/plant-textures.js';
import { createShadeTrees } from '../plants/plant-shade-trees.js';

const PASSING = Object.freeze({ from: 52, to: 70 }), // of `passing`
  LEAVES = 780; // metres past which no level draws a tree in full: in the largest picture a leaf is under a pixel there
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
  leaf: { ...OAK.leaf, tile: 'broad', card: 0.66, shade: 0.34, greens: [0x5a7038, 0x667a3c, 0x506632, 0x6f8344, 0x5f713c] },
  far: { tile: 'broadBough', card: 1.25, each: 2, cell: 0.8 },
});

const FORMS = [
  {},
  { crown: { ...STREET_PLANE.crown, top: 11.8, reach: 2.4, lobes: 18 } },
  { crown: { ...STREET_PLANE.crown, foot: 4, top: 9.4, reach: 3, lobes: 16 } },
  { crown: { ...STREET_PLANE.crown, foot: 3.9, top: 8.2, reach: 1.9, lobes: 12 }, wood: { ...STREET_PLANE.wood, girth: 0.11 } },
];

/**
 * Grows the forms a town's street trees are dealt from.
 *
 * @param {number} [seed=0] The same seed grows the same trees.
 * @returns {Array<{ near: THREE.BufferGeometry, far: THREE.BufferGeometry, distant: THREE.BufferGeometry }>} Each form in full and for the
 *   distance, as the `models` of `createShadeTrees` (plant-shade-trees.js) take them, and as a mirror shows it from afar.
 */
function growStreetTrees(seed = 0) {
  return FORMS.map((form, i) => {
    const { near, far, distant } = growTree({ ...STREET_PLANE, ...form }, seed + 811 + i * 4099, { distant: true });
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
          // the sun comes through a leaf, yellower than it left
          if (vCard.z > 0.5) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.15, 0.45) * directionalLights[0].color * 0.11 * pow(max(0.0, dot(directionalLights[0].direction, -normalize(vViewPosition))) , 2.0);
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
 * @param {readonly { x: number, y: number, z: number, pick: number }[]} o.trees Where they stand, metres; `pick`, 0 to 1, deals out how
 *   large each is (`planQuarter(...).fittings.trees`).
 * @param {THREE.Object3D} o.group Where they are added.
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms What the town's surfaces share.
 * @param {number} [o.seed=0] The same seed grows the same trees.
 * @param {{ from: number, to: number }} [o.passing={ from: 52, to: 70 }] Metres from the eye over which a tree in full passes into its plain
 *   form, leaf by leaf.
 * @param {{ add: (trees: object[]) => void } | null} [o.crowns=null] Told of their crowns (`createSpaces(...).crowns`), for an eye that keeps out of the leaves.
 * @returns {{ update: (eye: THREE.Vector3) => void, setReach: (times: number) => void }} `update`, once a frame: draws those near the eye in full and the rest
 *   lightly. `setReach`: they pass so many times as far off, never nearer, for a level that holds nothing back (`reach` of `QUALITY_LEVELS`).
 */
export function createStreetTrees({ trees, group, uniforms, seed = 0, passing: over = PASSING, crowns = null }) {
  const models = growStreetTrees(seed),
    planted = trees.map(({ x, y, z, pick }) => [x, z, 0.74 + pick * 0.36, y]),
    material = createStreetTreeMaterial(uniforms),
    half = (over.to - over.from) / 2,
    halfway = { value: over.from + half };
  crowns?.add(
    crownsOf(
      models[0].far,
      planted.map(([x, z, grown, y]) => ({ x, y, z, grown })),
    ),
  );
  // Plants all trees in one of their forms, in squares of its own size: `keep` says which of a square's two meshes that is.
  const plant = (beyond, cellSize, keep) => {
    const cells = [],
      passing = reachOf(material, halfway, beyond, 2 * half, true),
      { buildShadeTrees } = createShadeTrees({
        ground: () => 0,
        group,
        cellSize,
        material: () => passing,
        standColourDrift: (x, z, tone, out) => out.fill(0.72 + 0.3 * tone),
        addCell(cell) {
          const { kept, other } = keep(cell);
          kept.visible = true;
          group.remove(other);
          cells.push({ kept, other, x: cell.cx, z: cell.cz, radius: cell.r });
        },
      });
    buildShadeTrees(planted, [{ upTo: 9, scale: 1, models }]);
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
    cell.mirrored = instancedTwin(models.find(({ far }) => far === kept.geometry).distant, kept.material, kept);
    cell.mirrored.layers.set(RENDER_LAYERS.mirrorOnly);
    cell.mirrored.receiveShadow = true;
    cell.mirrored.matrixAutoUpdate = false;
    group.add(cell.mirrored);
  }
  return {
    setReach(times) {
      const usual = over.from + half;
      halfway.value = Math.max(usual, Math.min(LEAVES, usual * times));
    },
    update(eye) {
      for (const { kept, first, other, x, z, radius } of full) {
        const away = Math.hypot(x - eye.x, z - eye.z, eye.y) - radius;
        kept.visible = away < halfway.value + half;
        first.visible = away < LEAVES_DEEP;
        other.layers.set(kept.visible ? RENDER_LAYERS.mirrorOnly : RENDER_LAYERS.shadowOnly);
      }
      for (const { kept, mirrored, x, z, radius } of plain)
        kept.visible = mirrored.visible = Math.hypot(Math.hypot(x - eye.x, z - eye.z) + radius, eye.y) > halfway.value - half;
    },
  };
}
