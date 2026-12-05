/**
 * A hearth against a room's wall: a chimney breast of stone up to the ceiling, its firebox with a sooted back and cheeks, a
 * lintel and a mantel shelf, a hearthstone, and a fire of logs on iron dogs that lights the room (an emitter of its baked light
 * and a fire site), with the box under the mantel its smoke is held in.
 * @module
 */

import { dim } from '../math/color.js';
import { C, createUnitShapes } from './primitives.js';
import { bar, occludeRoom, onWall, put, shape, wallBox } from './room-frame.js';

const IRON = [0.05, 0.045, 0.04],
  STONE = 0x857b6c,
  OAK_MANTEL = 0x4a3626,
  LOGS = 0x3a2a1c,
  SOOT_BACK = [0.035, 0.03, 0.028],
  SOOT_CHEEK = [0.06, 0.05, 0.045];

/**
 * Makes a room's hearth builder.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): the logs are cylinders.
 * @param {(site: object) => void} [options.addSite] - Takes the fire site a hearth makes: `{ space, type: 'fire', x, y, z, rate,
 * size, hot, soot, lift, light }` in world coordinates, as a world's flames and smoke read one.
 * @returns {{ hearth: Function }}
 */
export function createRoomHearth({ shapes: U = createUnitShapes(), addSite = () => {} } = {}) {
  /**
   * A hearth against a wall (`wallFrame`) at s metres along it, its breast up to the ceiling at h.
   * @param {object} [o] - `wide` (the chimney breast, 2 m), `deep` (0.65 m), `open` and `high` (the firebox's opening, 1.2 by
   * 1.05 m), `tone` (the stone's sRGB hex), `light` (the fire's light in units of a small fire, 0.9), `fire` (its flames' size).
   * @returns {{ y: number, d: number }} The height of the mantel's top and its depth from the wall, for what is set on it.
   */
  function hearth(R, W, s, h, o = {}) {
    const wide = o.wide ?? 2.0,
      deep = o.deep ?? 0.65,
      open = o.open ?? 1.2,
      high = o.high ?? 1.05,
      stone = C(o.tone ?? STONE),
      gb = R.B.stone;
    for (const side of [-1, 1]) {
      const sCheek = s + side * (open / 2 + (wide - open) / 4);
      wallBox(gb, R, W, sCheek, deep / 2, 0, (wide - open) / 2, high, deep, dim(stone, 0.95));
      const [cx, cz] = onWall(W, sCheek, deep / 2);
      occludeRoom(R, cx, 0, cz, (wide - open) / 2, high, deep * 0.9, W.ry);
    }
    wallBox(gb, R, W, s, deep / 2 + 0.05, high, wide + 0.2, 0.12, deep + 0.1, dim(stone, 1.06)); // the lintel stone
    wallBox(gb, R, W, s, deep / 2 + 0.08, high + 0.12, wide + 0.35, 0.08, deep + 0.18, dim(C(OAK_MANTEL), 1.0)); // an oak mantel shelf over it
    wallBox(gb, R, W, s, deep / 2, high + 0.2, wide - 0.1, h - high - 0.2, deep, dim(stone, 0.9)); // the breast up to the ceiling
    {
      const [bx, bz] = onWall(W, s, deep / 2);
      occludeRoom(R, bx, high + 0.05, bz, wide - 0.1, Math.max(0.2, h - high - 0.05), deep * 0.9, W.ry);
    }
    wallBox(gb, R, W, s, 0.03, 0, open, high, 0.06, SOOT_BACK); // the sooted back
    for (const side of [-1, 1]) wallBox(gb, R, W, s + side * (open / 2 - 0.03), deep / 2, 0, 0.06, high - 0.02, deep - 0.02, SOOT_CHEEK); // its sooted cheeks
    wallBox(gb, R, W, s, deep / 2 + 0.25, -0.04, wide + 0.5, 0.06, deep + 0.5, dim(stone, 0.72)); // the hearthstone
    for (const side of [-1, 1]) {
      const [x, z] = onWall(W, s + side * 0.32, 0.3);
      put(R.B.metal, R, x, 0, z, 0.05, 0.22, 0.42, IRON, W.ry);
    }
    for (let i = 0; i < 3; i++) {
      const [x, z] = onWall(W, s + 0.36 - 0.06 * i, 0.28 + 0.03 * i); // each log lies from here back along the wall
      shape(R.B.wood, R, U.cyl, dim(C(LOGS), 0.7 + 0.15 * i), x, 0.14 + i * 0.09, z, 0.12, 0.72, 0.12, W.ry + 0.2 * i, 0, Math.PI / 2);
    }
    const [fx, fz] = onWall(W, s, 0.3);
    const [emitX, emitZ] = onWall(W, s, Math.max(0.45, deep * 0.72));
    const firePower = o.light ?? 0.9;
    R.lamps.push({
      x: R.O.x + emitX,
      y: 0.46,
      z: R.O.z + emitZ,
      r: 1.0,
      g: 0.56,
      b: 0.22,
      power: firePower * 1.9,
      range: 9.8,
    });
    R.fireboxes.push({ x: R.O.x + fx, z: R.O.z + fz, ux: W.ux, uz: W.uz, halfWidth: open / 2, depth: deep, top: high });
    addSite({
      space: R.id,
      type: 'fire',
      x: R.O.x + fx,
      y: 0.3,
      z: R.O.z + fz,
      rate: 5,
      size: o.fire ?? 0.32,
      hot: 1,
      soot: 0.15,
      lift: 0.6,
      light: firePower,
    });
    const [bx, bz] = onWall(W, s, deep / 2 + 0.1);
    bar(R, bx, bz, wide / 2 + 0.1, deep / 2 + 0.2, W.ry);
    return { y: high + 0.2, d: deep + 0.08 };
  }

  return { hearth };
}
