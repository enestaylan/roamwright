/**
 * Where hair springs from the skin and what every kind of it shares (person-hair.js, facial-hair.js): roots spread over a zone of the sculpted head, the bones the
 * skin there follows, and the locks of a head going grey. Plain numbers, so that a worker can grow it.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { cross } from '../../math/numbers/vectors.js';
import { HEAD, NECK } from '../bodies/figure-bones.js';
import { neckFollow } from './neck-follow.js';

/** How many more locks stand along a hairline than inside it, each as much finer. */
const EDGE_HAIR = 2.6;
const TRIANGLE = 7; // about how far from its middle a triangle of the head reaches (millimetres)

const GREY = { colour: [0.43, 0.42, 0.4], share: 0.4 }; // a hair gone grey (linear), and how many of a lock's are: a lock all grey is a white fleck
/** A colour (linear) as a lock of it streaked with grey has it. */
const greyed = colour => colour.map((v, k) => lerp(v, GREY.colour[k], GREY.share));
/**
 * The colour of the next lock: of a head going grey, some of them are streaked with it.
 *
 * @param {number[]} colour Linear.
 * @param {number} grey The share gone grey, 0 to 1.
 * @param {() => number} chance Gives the next number from 0 to 1.
 * @returns {number[]} The colour, or that of a streaked lock.
 */
const nextColour = (colour, grey, chance) => (grey && chance() < grey ? greyed(colour) : colour);
/**
 * Roots spread evenly over the skin where a zone lets hair grow.
 *
 * @param {object} head The near head: its `mesh`.
 * @param {(x: number, y: number, z: number) => number} zone How thick hair stands at a place, 0 to 1.
 * @param {number} perArea How many to a square centimetre.
 * @param {() => number} chance Gives the next number from 0 to 1.
 * @param {number} [more=2.6] How many times as close they stand along its edge, and finer.
 * @yields {{ root: number[], thick: number }} A place on the sculpted head, and how thick hair stands there.
 * @returns {Generator<{ root: number[], thick: number }>} The roots, one after another.
 */
function* rootsOver(head, zone, perArea, chance, more = EDGE_HAIR) {
  const { at, index } = head.mesh;
  let owed = chance();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      thick = zone((at[a] + at[b] + at[c]) / 3, (at[a + 1] + at[b + 1] + at[c + 1]) / 3, (at[a + 2] + at[b + 2] + at[c + 2]) / 3);
    if (thick <= 0.02) continue;
    const u = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]],
      v = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]],
      area = Math.hypot(...cross(u, v)) / 200; // square centimetres
    owed += area * perArea * lerp(more, 1, Math.min(1, thick * 1.6)); // fine short hair along the edge, and more of it
    while (owed >= 1) {
      owed--;
      let [r, s] = [chance(), chance()];
      if (r + s > 1) [r, s] = [1 - r, 1 - s];
      yield { root: [0, 1, 2].map(k => at[a + k] + u[k] * r + v[k] * s), thick };
    }
  }
}

/**
 * The same with every root weighed at its own place and not by the middle of the triangle it lies in: a clean line across the brow then runs
 * as it is drawn, and not along the triangles' edges.
 *
 * @param {object} head The near head: its `mesh`.
 * @param {(x: number, y: number, z: number) => number} zone How thick hair stands at a place, 0 to 1.
 * @param {number} perArea How many to a square centimetre.
 * @param {() => number} chance Gives the next number from 0 to 1.
 * @param {number} more How many times as close they stand along its edge, and finer.
 * @yields {{ root: number[], thick: number }} A place on the sculpted head, and how thick hair stands there.
 * @returns {Generator<{ root: number[], thick: number }>} The roots, one after another.
 */
function* rootsAlong(head, zone, perArea, chance, more) {
  const near = (x, y, z) => Math.max(zone(x, y, z), 0.4 * zone(x, y + TRIANGLE, z));
  for (const { root } of rootsOver(head, near, perArea, chance, more)) {
    const thick = zone(root[0], root[1], root[2]);
    if (thick > 0.02) yield { root, thick };
  }
}

const _follows = [1, 0];
/**
 * What the skin at a place follows besides, of the share that is left: the head and, down the nape and the throat, the neck's own bone.
 *
 * @param {number[]} place On the sculpted head.
 * @param {number[]} held The bones a point follows and their shares, bone then share: added to.
 * @param {number} left The share that is left.
 */
function withNeck([x, y, z], held, left) {
  const [head] = neckFollow(x, y, z, _follows);
  if (head < 0.99) held.push(NECK, left * (1 - head));
  held.push(HEAD, 1);
}
export { EDGE_HAIR, greyed, nextColour, rootsAlong, rootsOver, withNeck };
