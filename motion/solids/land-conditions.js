/**
 * What a land with towns, rivers and a coast is like at any point of it: whether paving lies underfoot, and how much of a stream, the shore, a town
 * and its harbour is heard there. These are the samplers `stoneUnder` and `heardAt` ask of a land (motion/solids/space-conditions.js).
 *
 * ```js
 * const pavedAt = landPaving({ decks: [], frames: [], onRoad: (x, z) => Math.abs(x) < 3 });
 * pavedAt(1, 40); // true
 * const heard = landSounds({ frames: [], bank: x => Math.abs(x - 30), shore: () => 500, waterside: () => 0 })(31, 0, {});
 * heard.stream; // 1, by the river at x 30
 * ```
 *
 * A town's frame says where a point is in it (`u(x, z)` along its front, `v(x, z)` inland) and holds its `plan` (`half`, `depth`, `quayHalf`, and
 * `inland` for one with no harbour) and the mask of its `paving`.
 *
 * @level world
 * @need which sounds of a town, a harbour, a river or the sea are heard at a place in the open, and where a town's paving lies
 * @module
 */
import { cellIsSet } from '../../geometry/ground/cell-mask.js';
import { sstep } from '../../math/numbers/scalar.js';
import { deckTop } from './spaces.js';

// metres from a river's bank from which it is not heard, and is wholly; and from its middle, how far off one is looked for
const PURL = { gone: 55, whole: 4, reach: 160 };

/**
 * Tells where paving lies.
 *
 * @param {object} land
 * @param {{ surface?: string }[]} land.decks The land's raised floors. Builders may append to it later; only those of `surface: 'stone'` count.
 * @param {object[]} land.frames Its towns' frames; the list may grow too.
 * @param {(x: number, z: number) => boolean} land.onRoad Whether a paved road is there.
 * @returns {(x: number, z: number) => boolean}
 */
export function landPaving({ decks, frames, onRoad }) {
  const stone = [];
  let filed = 0;
  return (x, z) => {
    while (filed < decks.length) {
      const deck = decks[filed++];
      if (deck.surface === 'stone') stone.push(deck);
    }
    if (deckTop(stone, x, z) > -Infinity) return true;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.paving && cellIsSet(f.paving, f.u(x, z) + f.plan.half, f.v(x, z))) return true;
    }
    return onRoad(x, z);
  };
}

/**
 * Tells what is heard.
 *
 * @param {object} land
 * @param {object[]} land.frames Its towns' frames; the list may grow.
 * @param {(x: number, z: number, reach: number) => number} land.bank Metres to the nearest river's bank, looked for no farther than `reach`.
 * @param {(x: number, z: number) => number} land.shore Metres to the sea's or a lake's shore, less than 0 out on the water.
 * @param {(x: number, z: number) => number} land.waterside 0 to 1, how near a water's edge it is that no shore is told of.
 * @returns {(x: number, z: number, out: object) => object} Writes `stream`, `shore`, `city` and `harbour`, each 0 to 1, and an empty `region` into `out`.
 */
export const landSounds =
  ({ frames, bank, shore, waterside }) =>
  (x, z, out) => {
    out.region = '';
    out.stream = sstep(PURL.gone, PURL.whole, bank(x, z, PURL.reach)); // a river runs past: a purl, where the sea and a lake lap
    out.shore = Math.max(sstep(140, 12, Math.abs(shore(x, z))), waterside(x, z) * (1 - 0.7 * out.stream));
    out.city = out.harbour = 0;
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i],
        p = f.plan,
        u = Math.abs(f.u(x, z)),
        v = f.v(x, z);
      out.city = Math.max(out.city, sstep(100, 0, Math.max(u - p.half, -v, v - p.depth)));
      if (!p.inland) {
        const quay = sstep(115, 12, Math.max(u - p.quayHalf, Math.abs(v)));
        out.harbour = Math.max(out.harbour, quay);
      }
    }
    out.shore = Math.max(out.shore, out.harbour);
    return out;
  };
