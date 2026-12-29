/**
 * What makes a room the inside of a ship: the ribs of the hull and the knees that carry the deck over them, the ladder up to a
 * hatch, cargo stowed in the hold, windows across the stern and round portlights in the side. Each is laid in a room's frame
 * (`startRoom` of `room-frame.js`), the hull running along z with its stern at the greater z. They stand apart from the room kit,
 * so that only a room aboard loads them.
 *
 * ```js
 * const { hullRibs } = createRoomShipboard();
 * hullRibs(room, { half: 2.6, from: -5, to: 5, ceiling: 2.1 });
 * ```
 *
 * @level place
 * @need a cabin or a hold inside a ship, with ribs, a ladder, cargo and stern windows
 * @module
 */

import { C, createUnitShapes, stick } from '../builder/primitives.js';
import { furnish } from './furnish.js';
import { bar, put, shape } from './room-frame.js';

/**
 * Makes the builders of a ship's rooms. All colours are sRGB hex, all lengths metres.
 *
 * @param {object} [options]
 * @param {object} [options.shapes] The unit shapes (`createUnitShapes`).
 * @returns {{ hullRibs: Function, hatchLadder: Function, cargoStack: Function, sternWindows: Function, portlight: Function }}
 *
 * `hullRibs(room, { half, from, to, ceiling, step, tone })`: the ribs of both sides with their deck beams.
 *
 * `hatchLadder(room, x, z, ceiling, { tone, coaming, grating })`: a steep ladder and the hatch over it.
 *
 * `cargoStack(room, x, z, { crates, barrels, bales, yaw, tone, cloth, cord })`: stowed goods.
 *
 * `sternWindows(room, z, xs, { y, width, height, frame, glass, weight })`: a row of windows that let the day in.
 *
 * `portlight(room, x, y, z, { side, rim, glass, weight })`: one round window in the side.
 */
export function createRoomShipboard({ shapes = createUnitShapes() } = {}) {
  /**
   * The ribs of a hull along both sides of a room, each curving in to a beam under the deck.
   * @param {object} room The room.
   * @param {object} hull
   * @param {number} hull.half Half the width between the sides.
   * @param {number} hull.from Where the room begins along z; `to` where it ends.
   * @param {number} hull.to
   * @param {number} hull.ceiling The height of the deck over it.
   * @param {number} [hull.step=1.25] From one rib to the next.
   * @param {number} [hull.tone=0x3a2a1d] Its timber.
   */
  function hullRibs(room, { half, from, to, ceiling, step = 1.25, tone = 0x3a2a1d }) {
    const timber = C(tone);
    for (let z = from + 0.5; z <= to - 0.4; z += step) {
      for (const side of [-1, 1]) {
        put(room.B.wood, room, side * (half - 0.1), 0, z, 0.16, ceiling * 0.72, 0.15, timber);
        const foot = [room.O.x + side * (half - 0.1), ceiling * 0.65, room.O.z + z],
          head = [room.O.x + side * (half - 0.48), ceiling - 0.08, room.O.z + z];
        stick(room.B.wood, foot, head, 0.11, timber);
      }
      put(room.B.wood, room, 0, ceiling - 0.15, z, half * 2 - 0.12, 0.15, 0.14, timber);
    }
  }

  /**
   * A ladder from the floor up to a hatch in the deck, leaning towards -z.
   * @param {object} room The room.
   * @param {number} x The hatch's middle; `z` likewise.
   * @param {number} z
   * @param {number} ceiling The height of the deck.
   * @param {object} [options]
   * @param {number} [options.tone=0x4b3626] The ladder's wood.
   * @param {number} [options.coaming=0x28211b] The frame let into the deck beams.
   * @param {number} [options.grating=0x16171a] What closes the hatch.
   */
  function hatchLadder(room, x, z, ceiling, { tone = 0x4b3626, coaming = 0x28211b, grating = 0x16171a } = {}) {
    const wood = C(tone);
    put(room.B.wood, room, x, ceiling - 0.18, z, 1.5, 0.18, 1.8, C(coaming));
    put(room.B.metal, room, x, ceiling - 0.04, z, 1.15, 0.04, 1.4, C(grating));
    for (const side of [-0.34, 0.34]) {
      const foot = [room.O.x + x + side, 0, room.O.z + z + 0.52],
        head = [room.O.x + x + side, ceiling - 0.14, room.O.z + z - 0.18];
      stick(room.B.wood, foot, head, 0.045, wood);
    }
    const rungs = Math.floor((ceiling - 0.28) / 0.3);
    for (let i = 1; i <= rungs; i++) {
      const climbed = i / (rungs + 1);
      put(room.B.wood, room, x, climbed * (ceiling - 0.18), z + 0.52 - climbed * 0.7, 0.68, 0.036, 0.075, wood);
    }
  }

  /**
   * Goods stowed together: crates one on another, casks beside them and corded bales before them.
   * @param {object} room The room.
   * @param {number} x The crates' middle; `z` likewise.
   * @param {number} z
   * @param {object} [options]
   * @param {number} [options.crates=2] How many of each: `barrels` 1, `bales` 1.
   * @param {number} [options.yaw=0] The lowest crate's turn, radians; each one over it stands a little further round.
   * @param {number} [options.tone=0x6b5139] The crates' boards.
   * @param {number} [options.cloth=0xa98e62] The bales' sacking; `cord` what ties them.
   */
  function cargoStack(
    room,
    x,
    z,
    { crates = 2, barrels = 1, bales = 1, yaw = 0, tone = 0x6b5139, cloth = 0xa98e62, cord = 0x5a452e } = {},
  ) {
    const sacking = C(cloth);
    let y = 0;
    for (let i = 0; i < crates; i++) {
      const wide = 0.86 - i * 0.08,
        high = 0.68 - i * 0.04,
        deep = 0.72 - i * 0.06;
      furnish(room, 'crate', { x, y, z, yaw: yaw + i * 0.12, wide, deep, high: high - 0.018, wood: tone, bars: false }); // its lid lies over it
      y += high;
    }
    for (let i = 0; i < barrels; i++) furnish(room, 'barrel', { x: x + (i % 2 ? -0.68 : 0.68), z: z + (i > 0 ? 0.55 : -0.15), high: 0.78 });
    for (let i = 0; i < bales; i++) {
      const baleX = x + (i % 2 ? 0.62 : -0.62),
        baleZ = z + 0.58 + i * 0.25;
      put(room.B.cloth, room, baleX, 0, baleZ, 0.76, 0.48, 0.56, sacking, 0.15 * i);
      for (const side of [-0.22, 0.22]) put(room.B.wood, room, baleX + side, 0.02, baleZ, 0.035, 0.47, 0.58, C(cord), 0.15 * i);
    }
    bar(room, x, z, 0.92, 0.85);
  }

  /**
   * Windows side by side in a ship's stern, each letting the day into the room.
   * @param {object} room The room.
   * @param {number} z The stern wall's inner face.
   * @param {number[]} xs The middle of each window.
   * @param {object} [options]
   * @param {number} [options.y=1.28] The height of the sills.
   * @param {number} [options.width=0.68] A window's width; `height` 0.62.
   * @param {number} [options.frame=0x3a2a1e] The frames' wood; `glass` the panes' colour.
   * @param {number} [options.weight=0.7] How much of an open window's light comes through, 0 to 1.
   */
  function sternWindows(room, z, xs, { y = 1.28, width = 0.68, height = 0.62, frame = 0x3a2a1e, glass = 0x7d8a8e, weight = 0.7 } = {}) {
    const wood = C(frame),
      panes = C(glass);
    for (const x of xs) {
      put(room.B.wood, room, x, y - 0.05, z, width + 0.14, height + 0.1, 0.1, wood);
      put(room.B.glass, room, x, y, z - 0.065, width, height, 0.03, panes);
      room.windows.push({
        x: room.O.x + x,
        y: y + height * 0.5,
        z: room.O.z + z - 0.15,
        w: width,
        h: height,
        nx: 0,
        ny: 0,
        nz: -1,
        weight,
      });
    }
  }

  /**
   * A round window with a metal rim in the ship's side.
   * @param {object} room The room.
   * @param {number} x The side's inner face.
   * @param {number} y The window's middle, above the floor.
   * @param {number} z Its place along the side.
   * @param {object} [options]
   * @param {number} [options.side=1] Which side it is in: 1 at the greater x, -1 at the lesser.
   * @param {number} [options.rim=0x886c3e] The rim's metal; `glass` the pane's colour.
   * @param {number} [options.weight=0.9] How much of an open window's light comes through, 0 to 1.
   */
  function portlight(room, x, y, z, { side = 1, rim = 0x886c3e, glass = 0x889ea6, weight = 0.9 } = {}) {
    shape(room.B.metal, room, shapes.cyl16, C(rim), x, y, z, 0.58, 0.12, 0.58, 0, 0, Math.PI / 2);
    shape(room.B.glass, room, shapes.cyl16, C(glass), x - side * 0.03, y, z, 0.44, 0.04, 0.44, 0, 0, Math.PI / 2);
    room.windows.push({ x: room.O.x + x - side * 0.15, y, z: room.O.z + z, w: 0.46, h: 0.46, nx: -side, ny: 0, nz: 0, weight });
  }

  return { hullRibs, hatchLadder, cargoStack, sternWindows, portlight };
}
