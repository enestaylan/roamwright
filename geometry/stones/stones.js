/**
 * The one maker of loose stone: whatever lays a boulder, a block, a cobble or gravel takes its shape here, by what made it, and with
 * it the other stones of its family, so that no field of them is one stone over and over. Worker-safe.
 *
 * ```js
 * const boulder = new THREE.Mesh(stoneShape('boulder', { seed: 4 }), material),
 *   pebble = gravelStone('river'); // about 30 triangles: for thousands at a time
 * ```
 *
 * @level matter
 * @need a boulder, a cobble, a slab or gravel to lay by the thousand
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { STONE_KINDS, stoneBody } from './stone-body.js';
import { enterStone } from './stone-family.js';

/** How far apart the seeds of a family's stones are: a caller's own seeds, counted one by one, meet none of them. */
export const FAMILY_SEED = 7919;
const FAMILY = 3; // stones of a family, unless told otherwise: each is a draw call where they are instanced
// A stone of a hand's breadth or less, seen from a man's height: its breaks and hardly any skin between them.
const GRAVEL = Object.freeze({
  broken: Object.freeze({ high: 0.74, deep: 0.86, skin: 1, breaks: 4, chips: 0, stepped: 0, depth: 0.42 }),
  river: Object.freeze({ high: 0.7, deep: 0.86, skin: 5, breaks: 0, chips: 0, stepped: 0, square: 2.3, uneven: 0.02 }),
});

/**
 * A stone about a metre long, its middle at the origin and lying on a flat of its own, with others of its family
 * (`stoneFamily`): a builder and the instanced placers lay, at each place, the one that belongs there. Its vertex colours are
 * greys about 1, lighter at the breaks and darker at the foot, for a tint to each copy.
 *
 * @param {keyof typeof STONE_KINDS} made - What made it: `broken`, `block`, `slab`, `field`, `boulder`, `river` or `wind`.
 * @param {object} [options]
 * @param {number} [options.seed=1] - Which stone.
 * @param {string} [options.kind=made] - What it is entered as, for whoever asks what a shape is.
 * @param {number} [options.family=3] - How many stones it has with itself.
 * @param {number | null} [options.stands=null] - Metres: the share of it under the origin, for a stone that is set down by its foot.
 *   Null keeps the origin at its middle.
 * @param {object} [options.form] - Numbers of its own over those of its kind (`stoneBody`): its sizes, `skin`, `foot`...
 * @returns {THREE.BufferGeometry} `position`, `normal` and `color`, three corners to a triangle.
 */
export function stoneShape(made, { seed = 1, kind = made, family = FAMILY, stands = null, form = {} } = {}) {
  const shapeOf = i => {
    const { position, normal, color } = stoneBody(mulberry32(seed + i * FAMILY_SEED), { ...STONE_KINDS[made], ...form }),
      geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    if (stands !== null) {
      geometry.computeBoundingBox();
      geometry.translate(0, -geometry.boundingBox.min.y - stands, 0);
    }
    return geometry;
  };
  return enterStone(shapeOf(0), kind, () => Array.from({ length: family - 1 }, (_, i) => shapeOf(i + 1)));
}

/**
 * A stone of gravel, for thousands at a time: about 30 triangles, a metre across before it is made small.
 *
 * @param {'broken' | 'river'} [made='broken'] - Sharp from a slope, or rolled round by water.
 * @param {object} [options] - As {@link stoneShape}'s, the same defaults.
 * @param {object} [options.form] - Numbers of its own over the gravel's: sizes in metres, `skin`, `breaks`...
 * @returns {THREE.BufferGeometry}
 */
export function gravelStone(made = 'broken', { form, ...options } = {}) {
  return stoneShape(made, { ...options, form: { ...GRAVEL[made], ...form } });
}
