/**
 * What people leave about them in a room: the cover drawn up over one who lies in bed, the cards of a game and a crossbow laid on a
 * table. Each builds into a room started with `startRoom`, in its frame.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { put, shape, turn } from './room-frame.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const COVER_LIFT = 0.022, // metres: the cloth's own thickness over what is under it
  CARD_FACE = [0.72, 0.68, 0.58],
  CARD_BACK = [0.32, 0.12, 0.1];

// How high a sleeper on the back lifts the cover, as a share of the chest's height, from the chest (0) past the toes (1).
const OVER_BODY = [
  [0, 0.94],
  [0.14, 1],
  [0.32, 0.82],
  [0.5, 0.72],
  [0.64, 0.62],
  [0.76, 0.84],
  [0.86, 1.25],
  [0.93, 1.18],
  [1, 0],
];
function overBody(v) {
  for (let i = 1; i < OVER_BODY.length; i++) {
    const [a, ha] = OVER_BODY[i - 1],
      [b, hb] = OVER_BODY[i];
    if (v <= b) return ha + (hb - ha) * sstep(0, 1, (v - a) / (b - a));
  }
  return 0;
}

/**
 * Makes the builders of a room's belongings.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which says how each card lies.
 * @returns {{ coverlet: Function, cards: Function, laidCrossbow: Function }}
 */
export function createRoomBelongings({ shapes: unitShapes = createUnitShapes(), hash = createHash() } = {}) {
  /**
   * A cover drawn over somebody who lies on the back, from the chest to past the toes: it rises over the body and lies slack on
   * the bed beside it.
   * @param {object} room - The room.
   * @param {number} x - The middle of the cover's upper edge, over the chest.
   * @param {number} y - The bed's top.
   * @param {number} z - The middle of the cover's upper edge.
   * @param {object} [o]
   * @param {number} [o.yaw=0] - Which way the feet lie: 0 towards +z.
   * @param {number} [o.length=1.3] - From the upper edge past the toes.
   * @param {number} [o.width=0.8] - Across the bed.
   * @param {number} [o.body=0.5] - How broad the body is under it.
   * @param {number} [o.high=0.25] - The chest's height over the bed.
   * @param {number} [o.tone=0x6d5a46] - The cloth.
   */
  function coverlet(room, x, y, z, { yaw = 0, length = 1.3, width = 0.8, body = 0.5, high = 0.25, tone = 0x6d5a46 } = {}) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      cloth = C(tone);
    sampleSurface(
      room.B.cloth,
      26,
      22,
      (u, v) => {
        const across = (u - 0.5) * width,
          narrow = 1 - 0.14 * sstep(0.3, 0.52, v) + 0.36 * sstep(0.54, 0.74, v), // over the legs, and out again over the turned feet
          round = Math.max(0, 1 - (Math.abs(across) / ((body / 2) * narrow)) ** 2.6),
          slack = 1 - Math.min(1, round * 3),
          crease = Math.sin(v * 19 + 3 * u + Math.sin(u * 9)) * 0.5 + 0.5,
          along = v * length + 0.02 * Math.sin(u * 7 + 0.6) * (1 - v),
          h = COVER_LIFT + high * overBody(v) * Math.sqrt(round) + 0.018 * crease * slack + 0.009 * crease * (1 - slack);
        return [room.O.x + x + across * cos + along * sin, y + h, room.O.z + z - across * sin + along * cos];
      },
      (u, v) => dim(cloth, v < 0.07 ? 1.2 : 0.92 + 0.12 * Math.sin(v * 19 + 3 * u) ** 2),
    );
  }

  /**
   * The cards of a game left on a table, some of them face up.
   * @param {object} room - The room.
   * @param {number} x - The middle of them.
   * @param {number} y - What they lie on.
   * @param {number} z - The middle of them.
   * @param {number} count - How many.
   * @param {number} seed - Which game.
   */
  function cards(room, x, y, z, count, seed) {
    for (let i = 0; i < count; i++) {
      const angle = hash(i, seed, 7301) * Math.PI * 2,
        out = 0.08 + 0.22 * hash(seed, i, 7302),
        tone = hash(i, i, 7303) > 0.5 ? CARD_FACE : CARD_BACK;
      put(room.B.cloth, room, x + Math.cos(angle) * out, y + 0.001 + i * 0.0015, z + Math.sin(angle) * out, 0.06, 0.003, 0.09, tone, angle);
    }
  }

  /**
   * A heavy crossbow laid flat on a table: the stock, the bow of laid-up iron strips, the cable drawn between its ends, the
   * trigger bar and, where a quarrel would lie, an open basket of ribs that takes a round shot.
   * @param {object} room - The room.
   * @param {number} x - The middle of the stock.
   * @param {number} y - What it lies on.
   * @param {number} z - The middle of the stock.
   * @param {object} [o]
   * @param {number} [o.yaw=0] - It points to +z at 0.
   * @param {number} [o.long=0.86] - The stock's length.
   * @param {number} [o.wide=0.84] - From one end of the bow to the other.
   * @param {number} [o.wood=0x5a3c26] - The stock.
   * @param {number[]} [o.iron] - The bow, linear RGB.
   * @param {number|null} [o.shot=null] - The colour of a round shot in the basket, or none.
   */
  function laidCrossbow(
    room,
    x,
    y,
    z,
    { yaw = 0, long = 0.86, wide = 0.84, wood = 0x5a3c26, iron = [0.17, 0.17, 0.18], shot = null } = {},
  ) {
    const timber = C(wood),
      piece = (B, u, v, up, sx, sy, sz, col, spin = 0) => {
        const [px, pz] = turn(x, z, yaw, u, v);
        put(B, room, px, y + up, pz, sx, sy, sz, col, yaw + spin);
      },
      fore = long / 2;
    piece(room.B.wood, 0, 0.02, 0.012, 0.055, 0.06, long * 0.92, timber);
    piece(room.B.wood, 0, -fore * 0.82, 0, 0.062, 0.105, long * 0.2, dim(timber, 0.85)); // the butt
    piece(room.B.metal, 0, -fore * 0.28, 0, 0.012, 0.018, long * 0.24, iron); // the trigger bar under the stock
    // the bow in four lengths a side, sweeping back; ten strips are a dark line along each edge
    const tips = [];
    for (const side of [-1, 1]) {
      let u = 0,
        v = fore * 0.8;
      for (let k = 0; k < 4; k++) {
        const angle = 0.12 + k * 0.2,
          reach = wide / 8,
          du = Math.cos(angle) * reach,
          dv = -Math.sin(angle) * reach;
        piece(
          room.B.metal,
          side * (u + du / 2),
          v + dv / 2,
          0.03 - k * 0.003,
          reach * 1.08,
          0.036 - k * 0.005,
          0.034 - k * 0.004,
          iron,
          side * angle,
        );
        piece(
          room.B.metal,
          side * (u + du / 2),
          v + dv / 2,
          0.044 - k * 0.004,
          reach * 1.08,
          0.004,
          0.04 - k * 0.004,
          dim(iron, 1.7),
          side * angle,
        );
        u += du;
        v += dv;
      }
      tips.push([side * u, v]);
    }
    const [[a, tip], [b]] = tips;
    piece(room.B.cloth, (a + b) / 2, tip, 0.05, Math.abs(b - a), 0.009, 0.009, C(0xb7a582));
    // the basket: ribs round a hollow before the cable
    for (let i = 0; i < 5; i++) {
      const angle = (i / 4 - 0.5) * 2.3;
      piece(room.B.metal, Math.sin(angle) * 0.072, fore * 0.42, 0.075 + (1 - Math.cos(angle)) * 0.05, 0.012, 0.012, 0.17, dim(iron, 1.3));
    }
    if (shot !== null) {
      const [px, pz] = turn(x, z, yaw, 0, fore * 0.42);
      shape(room.B.cloth, room, unitShapes.sph, C(shot), px, y + 0.15, pz, 0.135, 0.125, 0.15, yaw);
    }
  }

  return { coverlet, cards, laidCrossbow };
}
