/**
 * What creatures are drawn with where a world has no surface material of its own: hair, a bare hide, and the hide of small animals that move their own bodies.
 *
 * ```js
 * import * as THREE from 'three';
 * import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 *
 * const head = new THREE.Mesh(geometryOf(creaturePart('wyvern', 'head')), creatureMaterial(true)); // true: a bare hide
 * ```
 *
 * @level part
 * @need a material for a creature, its hair or its scales
 * @module
 */
import * as THREE from 'three';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';

const EVEN = 168; // the grey of a texture without a pattern
const own = { hair: null, hide: null, factory: null }; // the materials a page's creatures share where a world gives none

function plainTexture() {
  const even = new THREE.DataTexture(new Uint8Array([EVEN, EVEN, EVEN, 255]), 1, 1);
  even.needsUpdate = true;
  return even;
}

/**
 * What a creature is drawn with where a world has no surface material of its own: its hair, hair by hair near by, or its hide with its scales and folds. One of each is made
 * for the page and shared: do not dispose of it.
 *
 * @param {boolean} [bare=false] Whether it wears a hide and no coat.
 * @returns {THREE.Material} The material.
 */
export function creatureMaterial(bare = false) {
  const cover = bare ? 'hide' : 'hair';
  if (own[cover]) return own[cover];
  // a coat's outline is cut into the tips of its hairs, and what is seen between them is the inside of the skin behind
  return (own[cover] = surfaceOf(bare ? { hide: true } : { side: THREE.DoubleSide }));
}

function surfaceOf(options) {
  own.factory ??= { ...createSurfaceMaterialFactory(), tex: plainTexture() };
  const { surfaceMaterial, tex } = own.factory;
  return surfaceMaterial({
    ...{ kind: 'tri', vc: true, relief: false, skin: true, tex, folds: [tex, tex], gain: 255 / EVEN, rough: 0.9 },
    ...options,
  });
}

/**
 * The hide of small animals that move their own bodies as they are drawn, a shoal's fish or a swarm's insects, where a world has no surface material of its own.
 *
 * @param {object} motion What moves them (rendering/bodies/crowd-motion.js).
 * @returns {THREE.Material} The material, the caller's to let go.
 */
export const movingHide = motion => surfaceOf({ hide: true, motion });
