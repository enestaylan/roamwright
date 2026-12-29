/**
 * What a wood keeps of its dead: a trunk blown down with its root plate torn up, and the stump of one felled or snapped. Each is grown
 * as its living kind is (tree-grow.js), so it wears that kind's bark. Worker-safe.
 *
 * ```js
 * const { near } = growFallen(OAK, 5, { length: 8 });
 * const stump = growStump(OAK, 6);
 * ```
 *
 * @level whole
 * @need a fallen tree with its roots in the air, or a stump
 * @module
 */

import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { addParts, shapeParts } from './foliage.js';
import { growTree } from './tree-grow.js';

const WET = 0.95, // how far moss has taken wood that lies on the ground
  SUNK = 0.35, // how deep it has settled, as a share of its trunk's radius
  LIMBS = { step: 0.3, sight: 3, reached: 0.45, inertia: 0.7, rise: 0.02, wander: 0.5, sag: 0, most: 260 };

const deadWood = (wood, more) => ({ ...wood, moss: WET, exponent: 2, least: 0.012, farLeast: 0.05, ...more });

/**
 * A fallen trunk, lying along +x from its torn roots at the origin, its last limbs broken, its top gone.
 *
 * @param {object} species - The living kind (tree-species.js).
 * @param {object} species.wood Of it only the wood is read.
 * @param {number} seed - This one's own seed.
 * @param {object} [o]
 * @param {number} [o.length=7] - Metres of trunk.
 * @param {number} [o.girth] - Its radius at the foot; the living kind's by default, no more than 0.34 m.
 * @returns {{near: object, far: object}} Parts for `partsGeometry`.
 */
export function growFallen({ wood }, seed, { length = 7, girth = Math.min(wood.girth, 0.34) } = {}) {
  const grown = growTree(
      {
        bole: { height: length, clear: length * 0.45, lean: length * 0.03, wander: 0.1, snapped: true },
        crown: {
          foot: length * 0.55,
          top: length * 1.1,
          reach: 1.1,
          lobes: 5,
          size: [0.4, 0.7],
          flat: 1,
          profile: [1, 1, 0.8, 0.5],
          light: 90,
        },
        shoots: LIMBS,
        wood: deadWood(wood, { girth, stubs: 6, roots: 11, flare: 1.4 }),
      },
      seed,
    ),
    turn = mulberry32(seed ^ 0x5a17)() * Math.PI * 2,
    lying = new Matrix4()
      .makeTranslation(0, girth * (1 - SUNK), 0)
      .multiply(new Matrix4().makeRotationZ(-Math.PI / 2))
      .multiply(new Matrix4().makeRotationY(turn));
  return laid(grown, lying);
}

/**
 * The stump of a tree, knee-high, its roots still holding the ground.
 *
 * @param {object} species - The living kind (tree-species.js).
 * @param {object} species.wood Of it only the wood is read.
 * @param {number} seed - This one's own seed.
 * @param {object} [o]
 * @param {number} [o.height=0.6] - Metres it stands.
 * @returns {{near: object, far: object}} Parts for `partsGeometry`.
 */
export function growStump({ wood }, seed, { height = 0.6 } = {}) {
  const { near, far } = growTree(
    {
      bole: { height, clear: height, lean: 0.03, wander: 0.02, snapped: true },
      shoots: { step: height / 8 },
      wood: deadWood(wood, { girth: Math.min(wood.girth, 0.4), stubs: 0, flare: 1, moss: 0.7 }),
    },
    seed,
  );
  return { near, far };
}

function laid({ near, far }, matrix) {
  const lie = parts => {
    const out = shapeParts();
    addParts(out, parts, matrix);
    return out;
  };
  return { near: lie(near), far: lie(far) };
}
