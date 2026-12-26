/**
 * Seats of shell for riders on a beast's back: a pad with rolls before and behind the seat, and a cowl of ribs drawn round behind a rider's hips.
 *
 * ```js
 * import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
 * import { shellCowl, shellPad } from 'roamwright/geometry/animals/shell-saddle.js';
 *
 * const builder = new HideBuilder(),
 *   hues = { colour: 0x34271c, rim: 0x5a4430 };
 * shellPad(builder, { at: [0, 0.54, 0.4], long: 0.36, wide: 0.33, ...hues });
 * shellCowl(builder, { at: [0, 0.42, -0.1], ...hues });
 * ```
 *
 * Metres, Y up, the beast facing +z. A colour is 0xrrggbb or linear.
 *
 * @level part
 * @need a saddle of shell or horn for a mount of my own
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';

const GRAIN = 14; // mottles to a metre

/**
 * A pad that hangs down the beast's sides.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.at The middle of the seat, on its upper side.
 * @param {number} o.long Half its length, metres,
 * @param {number} o.wide and half its breadth.
 * @param {number} [o.thick=0.022] Half its thickness.
 * @param {number} [o.roll=0.05] How high the rolls before and behind the seat stand.
 * @param {number} [o.falls=0.24] How far its sides hang down.
 * @param {number} [o.least] The height nothing of it goes under: the beast's back there.
 * @param {number} o.colour
 * @param {number} o.rim The colour of its edge.
 */
export function shellPad(
  builder,
  { at: [x0, y0, z0], long, wide, thick = 0.022, roll = 0.05, falls = 0.24, least = -Infinity, colour, rim },
) {
  const [tone, edge] = [C(colour), C(rim)],
    [ACROSS, DOWN] = [6, 5]; // pieces to each side of its middle
  builder.blade(
    Array.from({ length: 2 * DOWN + 1 }, (_, r) => {
      const v = r / DOWN - 1,
        end = sstep(0.72, 1, Math.abs(v));
      return Array.from({ length: 2 * ACROSS + 1 }, (_, c) => {
        const u = c / ACROSS - 1,
          side = sstep(0.6, 1, Math.abs(u)),
          rolls = roll * Math.exp(-(((Math.abs(v) - 0.72) / 0.14) ** 2)) * (1 - side),
          thighs = 0.012 * sstep(0.3, 0.55, Math.abs(u));
        return [
          x0 - u * wide * (1 - 0.1 * v * v),
          Math.max(y0 - thick + rolls + thighs - falls * side ** 1.5 - 0.17 * end * end, least),
          z0 - v * long,
        ];
      });
    }),
    {
      thick: () => thick,
      color: (r, c, at) => {
        const near = Math.max(sstep(4.6, 6, Math.abs(c - ACROSS)), sstep(3.6, 5, Math.abs(r - DOWN)));
        return shade(blend(tone, edge, near), lerp(0.8, 1.2, mottle(at[0] * GRAIN, at[1] * GRAIN, at[2] * GRAIN)));
      },
      hide: () => [70, 0.7, HIDE.chitin, 0.35],
    },
  );
}

/**
 * A cowl: a shell of ribs round behind a rider's hips, highest in the middle.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.at The middle it is drawn round, at its foot.
 * @param {number} [o.round=1.25] How far it goes round to either side, radians from straight behind.
 * @param {[number, number]} [o.reach=[0.33, 0.23]] How far out it stands at its foot, to the side and behind.
 * @param {[number, number]} [o.leans=[0.05, 0.1]] How much farther at its edge.
 * @param {number} [o.high=0.4] How high it is in the middle, metres,
 * @param {number} [o.lower=0.2] and how much lower at its ends.
 * @param {number} [o.ribs=7] How many ribs it has.
 * @param {number} o.colour
 * @param {number} o.rim The colour of the ribs' crests.
 * @param {boolean} [o.plain=false] In few triangles and without ribs.
 */
export function shellCowl(
  builder,
  {
    at: [x0, y0, z0],
    round = 1.25,
    reach = [0.33, 0.23],
    leans = [0.05, 0.1],
    high = 0.4,
    lower = 0.2,
    ribs = 7,
    colour,
    rim,
    plain = false,
  },
) {
  const [tone, edge] = [C(colour), C(rim)],
    pieces = plain ? 4 : 24,
    UP = 5,
    crest = r => Math.cos((r / pieces) * Math.PI * 2 * ribs);
  builder.blade(
    Array.from({ length: pieces + 1 }, (_, r) => {
      const a = lerp(-round, round, r / pieces),
        rib = plain ? 0 : 0.012 * crest(r);
      return Array.from({ length: UP + 1 }, (_, c) => {
        const up = c / UP,
          out = reach[0] + leans[0] * up + rib * sstep(0, 0.4, up);
        return [
          x0 - Math.sin(a) * out,
          y0 + (high - lower * (a / round) ** 2) * up,
          z0 - Math.cos(a) * (reach[1] + leans[1] * up * up + rib),
        ];
      });
    }),
    {
      thick: (_, up) => lerp(0.028, 0.012, up),
      color: (r, c) => shade(blend(tone, edge, 0.35 + 0.65 * (plain ? 0 : Math.max(0, crest(r)))), 0.8 + 0.08 * c),
      hide: () => [70, 0.6, HIDE.chitin, 0.4],
    },
  );
}
