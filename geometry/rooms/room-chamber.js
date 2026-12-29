/**
 * What stands in a hall, a temple or a tavern beside its tables and beds: an altar with its candles, a painted
 * panel on a wall and a bar with the shelves behind it. Each is laid in a room's frame (`startRoom` of `room-frame.js`)
 * and, but for the painting, bars the way as far as it reaches. They stand apart from the room kit, so that only a room that
 * wants one loads it.
 *
 * ```js
 * const kit = createRoomKit(),
 *   { altar } = createRoomChamber({ kit });
 * altar(room, 0, -2, { width: 1.8, depth: 0.8, height: 1 });
 * ```
 *
 * @level place
 * @need an altar with candles, a painting on a wall or a bar with its shelves
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { furnish } from './furnish.js';
import { bar, put, topRoom } from './room-frame.js';

const BAR_SHELVES = [0.35, 0.84, 1.29, 1.76, 2.22]; // metres: the boards behind a bar, from the floor up
const BAR_HIGH = 1.02; // metres: a bar's top

/**
 * Makes the builders of a chamber's fittings. Colours are sRGB hex unless said otherwise, all lengths metres.
 *
 * @param {object} options
 * @param {object} options.kit The room kit (`createRoomKit`) whose candles they take.
 * @returns {{ altar: Function, wallPainting: Function, barCounter: Function }}
 *
 * `altar(room, x, z, { y, width, depth, height, stone, cloth, candles })`: a block between a wider foot and a wider slab.
 *
 * `wallPainting(room, x, z, { y, width, height, yaw, ground, palette })`: bands of colour and a ring of short strokes.
 *
 * `barCounter(room, x, z, width, options)`: a counter along x, its customers at the greater z, and full shelves behind it.
 */
export function createRoomChamber({ kit }) {
  /**
   * An altar: a stone block on a wider foot under a wider slab, with candles in a row and a cloth over it if asked.
   * @param {object} room The room.
   * @param {number} x Its middle; `z` likewise.
   * @param {number} z
   * @param {object} [options]
   * @param {number} [options.y=0] The floor it stands on.
   * @param {number} [options.width=2.4] Along x; `depth` 1.1 along z, `height` 1.05 to the top of the slab.
   * @param {number} [options.stone=0xc2b59c] The block; the foot is a little darker, the slab a little lighter.
   * @param {number | null} [options.cloth=null] A runner over the slab, or none.
   * @param {number} [options.candles=2] How many burn on it, evenly spread.
   */
  function altar(room, x, z, { y = 0, width = 2.4, depth = 1.1, height = 1.05, stone = 0xc2b59c, cloth = null, candles = 2 } = {}) {
    put(room.B.stone, room, x, y, z, width + 0.24, 0.14, depth + 0.24, dim(C(stone), 0.88));
    put(room.B.stone, room, x, y + 0.14, z, width, height - 0.24, depth, C(stone));
    put(room.B.stone, room, x, y + height - 0.1, z, width + 0.18, 0.12, depth + 0.18, dim(C(stone), 1.06));
    if (cloth !== null) put(room.B.cloth, room, x, y + height + 0.02, z, width * 0.76, 0.03, depth + 0.22, C(cloth));
    for (let i = 0; i < candles; i++) {
      const candleX = candles === 1 ? x : x + (i / (candles - 1) - 0.5) * (width - 0.6);
      kit.lamp(room, 'candlestick', { x: candleX, y: y + height + 0.03, z });
    }
    bar(room, x, z, width / 2 + 0.16, depth / 2 + 0.16);
    topRoom(room, { x, z, hx: width / 2 + 0.09, hz: depth / 2 + 0.09, top: y + height + 0.02, under: y });
  }

  /**
   * A painted panel on a wall: upright bands of colour with a ring of short strokes over them.
   * @param {object} room The room.
   * @param {number} x The middle of its foot on the wall's face; `z` likewise.
   * @param {number} z
   * @param {object} options
   * @param {number} options.y The height of its foot.
   * @param {number} options.width Along the wall; `height` upwards.
   * @param {number} options.height
   * @param {number} [options.yaw=0] Which way it faces, radians: 0 towards +z.
   * @param {number} [options.ground=0xcbb998] The plaster it is painted on.
   * @param {number[]} [options.palette] Its colours, taken in turn.
   */
  function wallPainting(room, x, z, { y, width, height, yaw = 0, ground = 0xcbb998, palette = [0x8c3b26, 0x521c17, 0xd4be94, 0x3b5972] }) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      at = (u, up, out) => [x + u * cos + out * sin, y + up, z - u * sin + out * cos],
      colour = i => C(palette[i % palette.length]);
    put(room.B.plaster, room, ...at(0, 0, 0.02), width, height, 0.04, C(ground), yaw);
    for (let i = 0; i < 6; i++) {
      const u = ((i - 2.5) / 6) * (width - 0.4),
        high = height * (0.28 + ((i * 7) % 5) * 0.1);
      put(room.B.cloth, room, ...at(u, 0.18 + (i % 2) * 0.26, 0.045), width * 0.11, high, 0.02, colour(i), yaw);
    }
    const radius = Math.min(width, height) * 0.22;
    for (let i = 0; i < 10; i++) {
      const turned = (i / 10) * TAU,
        stroke = at(Math.cos(turned) * radius, height * 0.56 + Math.sin(turned) * radius, 0.052);
      put(room.B.cloth, room, ...stroke, 0.18, 0.08, 0.02, colour(i), yaw);
    }
  }

  /**
   * A bar: shelves of jugs and bottles against a wall, and before them a boarded counter with a jug, a candle and tankards.
   * @param {object} room The room.
   * @param {number} x Its middle.
   * @param {number} z The shelves' middle; the counter stands 1.7 m before them, towards +z.
   * @param {number} width Along x.
   * @param {object} [options]
   * @param {number} [options.jug=0x91613d] The jugs on the two lowest boards.
   * @param {number[]} [options.bottles] The bottles over them: most of them, and every third.
   * @param {number} [options.wood=0x5d412e] The counter's wood.
   */
  function barCounter(room, x, z, width, { jug = 0x91613d, bottles = [0x435444, 0x674129], wood = 0x5d412e } = {}) {
    furnish(room, 'openShelves', { x, z, wide: width, deep: 0.44, high: BAR_SHELVES.at(-1) + 0.1, shelves: BAR_SHELVES });
    BAR_SHELVES.forEach((y, shelf) => {
      for (let i = 1; i < width * 4; i++) {
        const at = { x: x - width / 2 + i * 0.25, y, z };
        if ((i * 3 + shelf) % 7 < 2) continue; // a gap here and there
        if (shelf < 2) furnish(room, 'jug', { ...at, color: jug, detail: 1 });
        else furnish(room, 'bottle', { ...at, color: (shelf + i) % 3 ? bottles[0] : bottles[1], detail: 1 });
      }
    });
    furnish(room, 'counter', {
      x,
      z: z + 1.7,
      wide: width,
      deep: 0.76,
      high: BAR_HIGH,
      wood,
      front: { panelled: false, every: 0.25 },
      rail: null,
    });
    furnish(room, 'jug', { x: x + 0.24, y: BAR_HIGH, z: z + 1.65 });
    kit.lamp(room, 'candlestick', { x: x - width * 0.38, y: BAR_HIGH, z: z + 1.7 });
    for (const along of [-0.5, 0.61, 0.85]) furnish(room, 'tankard', { x: x + along, y: BAR_HIGH, z: z + 1.88, yaw: along * 4 });
  }

  return { altar, wallPainting, barCounter };
}
