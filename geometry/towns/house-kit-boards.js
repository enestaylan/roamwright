/**
 * A boarded-up front: planks nailed across a body house's ground-storey door and across a share of its front's windows, each window by
 * its own roll (window-dress.js's BOARDS and DRESS_SALT.board), so that the far facade boards the same ones. Worker-safe.
 *
 * @level part
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { BOARDS, DRESS_SALT } from './window-dress.js';

/**
 * Lays the boards over a body house's front, its ground storey (kitBody, for a spec's `boarded`).
 * @param {object} kit - The kit.
 * @param {object} shapes - The unit shapes.
 * @param {Function} put - The front's placer (`facePut(0, ...)`).
 * @param {object} house - The house (its `seed`, `dress` and `st`).
 * @param {{ columns: number, pitch: number, door: number }} front - Its columns, their pitch in metres, and the door's column
 *   (-1 for none: a carriage arch).
 */
export function kitBoards(kit, shapes, put, house, { columns, pitch, door }) {
  const rand = mulberry32((house.seed ^ 0x5bd1e995) >>> 0), // its own stream: the house's goes on as it did without boards
    across = house.st.windowW + BOARDS.over;
  for (let k = 0; k < columns; k++) {
    const atDoor = k === door;
    if (!atDoor && !house.dress.under(0, 0, k, DRESS_SALT.board, BOARDS.share)) continue;
    const u = (k + 0.5 - columns / 2) * pitch,
      wide = atDoor ? BOARDS.doorWidth : across;
    for (const y of atDoor ? BOARDS.door : BOARDS.window)
      put(
        kit.wood,
        shapes.box,
        C(BOARDS.colour, 0.15, rand),
        u + (rand() - 0.5) * 0.08,
        y,
        0.12,
        wide + (rand() - 0.5) * 0.16,
        BOARDS.plank,
        0.05,
        (rand() - 0.5) * 0.14,
      );
  }
}
