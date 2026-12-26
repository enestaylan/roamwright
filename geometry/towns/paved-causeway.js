/**
 * An old road raised over sand or marsh on a bank of dressed stone: its paving of squared slabs, some gone, its kerbs, the courses of its banks laid back at a
 * slope. It is built in pieces along x, each at a height of its own that follows the ground and steps little from the last.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { causewayHeights, causewayPiece } from 'roamwright/geometry/towns/paved-causeway.js';
 *
 * const ground = x => Math.sin(x * 0.05) * 2;
 * causewayHeights({ pieces: 4, long: 12, heightAt: ground }).forEach((y, i) => {
 *   const middle = (i - 1.5) * 12;
 *   causewayPiece(into, { at: standing(middle, y, 0), stands: y - ground(middle), seed: i + 1 });
 * });
 * ```
 *
 * @level part
 * @need an old paved road on a bank through a desert or a marsh, half its slabs heaved or gone
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from '../props/craft.js';

/**
 * The heights of a causeway's pieces: over the highest ground under each, then eased so that no piece steps far from the next.
 *
 * @param {object} way
 * @param {number} way.pieces How many there are.
 * @param {number} way.long Metres of each.
 * @param {(along: number, across: number) => number} way.heightAt The ground, from the way's middle.
 * @param {number} [way.half=3] Half its breadth.
 * @param {number} [way.bank=1.5] How high it stands over the ground.
 * @param {number} [way.step=0.12] How far one may lie under the middle of its neighbours.
 * @returns {number[]} The height of each one's paving.
 */
export function causewayHeights({ pieces, long, heightAt, half = 3, bank = 1.5, step = 0.12 }) {
  const heights = Array.from({ length: pieces }, (_, i) => {
    let top = -Infinity;
    for (let along = 0; along <= long; along += long / 3)
      for (const across of [-half, 0, half]) top = Math.max(top, heightAt((i - pieces / 2) * long + along, across));
    return top + bank;
  });
  for (let pass = 0; pass < 6; pass++)
    for (let i = 1; i < pieces - 1; i++) heights[i] = Math.max(heights[i], (heights[i - 1] + heights[i + 1]) / 2 - step);
  return heights;
}

/** One piece of it along x, its joint in the middle of its paving. Joints: `top`; `banks`, the foot of each slope. */
export const causewayPiece = definePart(
  'causewayPiece',
  {
    long: [12, 1, 60, 'm'],
    half: [3, 0.5, 30, 'm'], // half its breadth between the kerbs
    slab: [1.5, 0.2, 6, 'm'],
    stands: [1.5, 0, 60, 'm'], // its paving over the ground under its middle
    founded: [3, 0, 60, 'm'], // how far it goes into that
    courses: [4, 0, 40], // of the bank's facing
    gone: [0.035, 0, 1], // the share of the slabs that are, the core showing
    worn: [0.03, 0, 0.4, 'm'], // how far the sunken ones lie under the rest
    kerb: [0.12, 0, 1, 'm'],
    stone: [0xa89a80],
  },
  (into, own) => {
    const { long, half, slab, stands, founded, courses, gone, worn, kerb, stone } = own,
      chance = mulberry32(own.seed),
      plain = C(stone),
      shade = (least, over) => dim(C(stone, 0.03, chance), least + over * chance()),
      deep = 0.28; // a slab's
    within(into, 'stone', own, builder => {
      builder.box(0, -stands - founded, 0, long + 0.02, stands + founded - deep, 2 * half + 0.6, dim(plain, 0.5));
      const [rows, across] = [long, 2 * half].map(side => Math.max(1, Math.round(side / slab)));
      for (let i = 0; i < rows * across; i++) {
        const lot = chance(),
          [each, broad] = [long / rows, (2 * half) / across];
        if (lot < gone) continue;
        builder.box(
          -long / 2 + ((i % rows) + 0.5) * each,
          -deep,
          -half + (Math.floor(i / rows) + 0.5) * broad,
          each - 0.03,
          deep - (lot > 0.9 ? worn : 0),
          broad - 0.03,
          shade(0.74, 0.3),
          (lot - 0.5) * 0.012,
        );
      }
      for (const side of [-1, 1]) {
        const stonesOf = Math.max(1, Math.round(long / 3)),
          each = long / stonesOf;
        if (kerb)
          for (let i = 0; i < stonesOf; i++)
            builder.box(-long / 2 + (i + 0.5) * each, -0.3, side * (half + 0.16), each - 0.04, 0.3 + kerb, 0.34, shade(0.86, 0.14));
        for (let course = 0; course < courses; course++) {
          // broken joints: a course begins half a block from the one over it
          const blocks = Math.max(1, Math.round(long / 2)),
            wide = long / blocks,
            shift = course % 2 ? wide / 2 : 0;
          for (let i = 0; i < blocks + (shift ? 1 : 0); i++) {
            const from = Math.max(-long / 2, -long / 2 + i * wide - shift),
              to = Math.min(long / 2, -long / 2 + (i + 1) * wide - shift);
            builder.box(
              (from + to) / 2,
              -0.7 - course * 0.5,
              side * (half + 0.5 + course * 0.5),
              to - from - 0.015,
              0.51,
              0.56,
              shade(0.6, 0.18),
            );
          }
        }
      }
    });
    const foot = half + 0.5 + courses * 0.5;
    return { top: standAt(own, [0, 0, 0], long, 2 * half), banks: [-1, 1].map(side => standAt(own, [0, -stands, side * foot], long, 2)) };
  },
);
