/**
 * Further pairs of arms, for a people whose row says at which heights its `shoulders` are: [1.43, 1.2] is somebody with four arms. Each pair is the
 * person's own arms once more, with their skin, their sleeves and their hands, on bones of its own.
 *
 * ```js
 * import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { growArms } from 'roamwright/geometry/people/more-arms.js';
 *
 * const built = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1);
 * growArms(built, [1.43, 1.24], { bends: { left: -1, right: -1, bones: BONES }, fingers: 4 }); // the first height is that of the arms it has
 * ```
 *
 * @level part
 * @need people with four arms, or six
 * @module
 */
import { ARM_BONES, ARM_L, ARM_R, FORE_L, FORE_R, HAND_L, HAND_R, MOST_PAIRS, OPEN_L, OPEN_R, SHOULDERS } from '../bodies/figure-bones.js';
import { appended, cornersOf, shareOn } from './skinned-arrays.js';

const HALF = 0.5,
  SUNK = 0.018, // how far inside the trunk's side a further shoulder turns (metres)
  NEAR = 0.035, // how far over and under it the trunk is measured
  SLOTS = 4;

/**
 * Where the bones of further arms are among a figure's: `from` the first of them on, one arm after another, the left one of a pair first.
 * @typedef {object} MoreArms
 * @property {number} from
 * @property {number} each How many bones an arm has: three, and those of its fingers where they bend.
 * @property {number[][]} at Where each arm's shoulder is, [x, y] metres.
 */

// The bone of a further arm that stands in for one of the first pair's; `first`, of that side's fingers, or -1.
function boneOf(bone, side, first, fingers) {
  if (bone === (side ? ARM_R : ARM_L)) return 0;
  if (bone === (side ? FORE_R : FORE_L)) return 1;
  if (bone === (side ? HAND_R : HAND_L) || bone === (side ? OPEN_R : OPEN_L)) return 2;
  return first >= 0 && bone >= first && bone < first + fingers ? ARM_BONES + bone - first : -1;
}

// The arms' triangles of some arrays once more, moved to another shoulder; `lists`, each a list of corners of the same points.
function copied(arrays, lists, { bones, to, move, taken }) {
  const picked = [],
    numbered = new Map(),
    corners = lists.map(index => {
      const kept = [];
      for (let t = 0; t < index.length; t += 3) {
        if (![0, 1, 2].every(k => shareOn(arrays, index[t + k], bones) >= HALF)) continue;
        for (let k = 0; k < 3; k++) {
          const i = index[t + k];
          if (!numbered.has(i)) numbered.set(i, picked.push(i) - 1);
          kept.push(numbered.get(i));
        }
      }
      return kept;
    });
  const out = {},
    count = arrays.position.length / 3 || 1;
  for (const [name, list] of Object.entries(arrays)) {
    if (name === 'index') continue;
    const size = list.length / count,
      own = (out[name] = new list.constructor(picked.length * size));
    picked.forEach((i, n) => {
      for (let k = 0; k < size; k++) own[n * size + k] = list[i * size + k];
    });
  }
  for (let n = 0; n < picked.length; n++) {
    out.position[n * 3] += move[0];
    out.position[n * 3 + 1] += move[1];
    for (let k = n * SLOTS; k < n * SLOTS + SLOTS; k++) {
      const own = out.skinWeight[k] ? to(out.skinIndex[k]) : -1;
      if (own >= 0) out.skinIndex[k] = taken + own;
    }
  }
  return { arrays: out, corners };
}

/**
 * Gives a built body further pairs of arms.
 * @param {object} built What a figure builder gives (figure-body.js): changed.
 * @param {object} built.parts Its arrays, whose own arms are copied: the new ones are put to them.
 * @param {{ flesh: object }} [built.head] Its head, where that is a mesh by itself; its flesh may hold some of the arms' skin.
 * @param {number[]} shoulders The heights of its shoulders, metres of somebody 1.8 m high; the first is the pair every person has.
 * @param {object} of
 * @param {{ right: number, left: number, bones: number }} of.bends Which hands' fingers bend, and how many bones the figure has (`bendingHands`).
 * @param {number} of.fingers How many bones a hand's fingers have.
 * @returns {?MoreArms}
 */
export function growArms(built, shoulders, { bends, fingers }) {
  const heights = shoulders.filter(high => Math.abs(high - SHOULDERS) > 0.01);
  if (!heights.length) return null;
  if (heights.length > MOST_PAIRS)
    throw new Error(`shoulders: a person has at most ${MOST_PAIRS + 1} pairs of arms, not ${heights.length + 1}`);
  const first = [bends.left, bends.right],
    each = ARM_BONES + (Math.max(...first) >= 0 ? fingers : 0),
    sides = [0, 1].map(side => {
      const to = bone => boneOf(bone, side, first[side], fingers),
        bones = new Set(Array.from({ length: bends.bones }, (_, i) => i).filter(bone => to(bone) >= 0));
      return { to, bones };
    }),
    both = new Set([...sides[0].bones, ...sides[1].bones]),
    skins = [built.parts, built.head?.flesh].filter(Boolean),
    // how far the trunk, with what is worn on it, goes to the side at a height
    halfAt = high => {
      let most = 0;
      for (const arrays of skins)
        for (let i = 0; i < arrays.position.length / 3; i++)
          if (Math.abs(arrays.position[i * 3 + 1] - high) < NEAR && shareOn(arrays, i, both) < 0.02)
            most = Math.max(most, Math.abs(arrays.position[i * 3]));
      return most || built.sx;
    },
    arms = { from: bends.bones, each, at: [] },
    { parts, head } = built;
  const add = [];
  for (const high of heights) {
    const out = Math.min(built.sx, halfAt(high) - SUNK);
    for (const side of [0, 1]) {
      const way = side ? 1 : -1;
      add.push({ ...sides[side], move: [way * (out - built.sx), high - SHOULDERS], taken: arms.from + arms.at.length * each });
      arms.at.push([way * out, high]);
    }
  }
  for (const one of add) {
    const { arrays, corners } = copied(parts, [cornersOf(parts)], one);
    built.parts = appended(built.parts, { ...arrays, index: corners[0] });
    if (!head?.flesh) continue;
    // the coarser corners of the flesh, which cast its shade, are of the same points
    const skin = copied(head.flesh, [head.flesh.index, head.shade], one),
      { flesh, shade } = built.head,
      before = flesh.position.length / 3,
      grown = appended(flesh, { ...skin.arrays, index: skin.corners[0] });
    built.head = { ...built.head, flesh: grown, shade: grown.index.constructor.from([...shade, ...skin.corners[1].map(i => i + before)]) };
  }
  return arms;
}
