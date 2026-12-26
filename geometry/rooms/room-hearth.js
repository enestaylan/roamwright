/**
 * A hearth against a room's wall: a chimney breast of stone up to the ceiling, its firebox with a sooted back and cheeks, a
 * lintel and a mantel shelf, a hearthstone, and a fire of logs on iron dogs that lights the room (an emitter of its baked light
 * and a fire site), with the box under the mantel its smoke is held in.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { bar, occludeRoom, onWall, put, shape, wallBox } from './room-frame.js';

const IRON = [0.05, 0.045, 0.04],
  STONE = 0x857b6c,
  OAK_MANTEL = 0x4a3626,
  LOGS = 0x3a2a1c,
  SOOT_BACK = [0.035, 0.03, 0.028],
  LIGHT_BEFORE = 0.4, // metres before the breast, and ...
  LIGHT_LIFT = 0.35, // ... over the fire: under the lintel
  SOOT_CHEEK = [0.06, 0.05, 0.045],
  PLAIN = { stone: 0x8a7965, slab: 0x9a8973, back: 0x302822, beam: 0x573c28, embers: 0x7c3116, ash: 0x3b3531 },
  PLAIN_FLAME = [1, 0.62, 0.26];

/**
 * Makes a room's hearth builder.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): the logs are cylinders.
 * @param {(site: object) => void} [options.addSite] - Takes the fire site a hearth makes: `{ space, type: 'fire', x, y, z, rate,
 * size, hot, soot, lift, light }` in world coordinates, as a world's flames and smoke read one.
 * @param {Function} [options.flame] - The room's flame (`createRoomFlames`), which lights a plain hearth.
 * @returns {{ hearth: Function, plainHearth: Function }}
 */
export function createRoomHearth({ shapes: unitShapes = createUnitShapes(), addSite = () => {}, flame = () => {} } = {}) {
  /**
   * A hearth against a wall (`wallFrame`) at `along` metres along it, its breast up to the ceiling at `height`.
   * @param {object} [options] - `wide` (the chimney breast, 2 m), `deep` (0.65 m), `open` and `high` (the firebox's opening, 1.2 by
   * 1.05 m), `tone` (the stone's sRGB hex), `light` (the fire's light in units of a small fire, 0.9), `fire` (its flames' size).
   * @returns {{ y: number, d: number }} The height of the mantel's top and its depth from the wall, for what is set on it.
   */
  function hearth(room, wall, along, height, options = {}) {
    const wide = options.wide ?? 2.0,
      deep = options.deep ?? 0.65,
      open = options.open ?? 1.2,
      high = options.high ?? 1.05,
      stone = C(options.tone ?? STONE),
      builder = room.B.stone;
    for (const side of [-1, 1]) {
      const sCheek = along + side * (open / 2 + (wide - open) / 4);
      wallBox(builder, room, wall, sCheek, deep / 2, 0, (wide - open) / 2, high, deep, dim(stone, 0.95));
      const [cx, cz] = onWall(wall, sCheek, deep / 2);
      occludeRoom(room, cx, 0, cz, (wide - open) / 2, high, deep * 0.9, wall.ry);
    }
    wallBox(builder, room, wall, along, deep / 2 + 0.05, high, wide + 0.2, 0.12, deep + 0.1, dim(stone, 1.06)); // the lintel stone
    wallBox(builder, room, wall, along, deep / 2 + 0.08, high + 0.12, wide + 0.35, 0.08, deep + 0.18, dim(C(OAK_MANTEL), 1.0)); // an oak mantel shelf over it
    wallBox(builder, room, wall, along, deep / 2, high + 0.2, wide - 0.1, height - high - 0.2, deep, dim(stone, 0.9)); // the breast up to the ceiling
    {
      const [bx, bz] = onWall(wall, along, deep / 2);
      occludeRoom(room, bx, high + 0.05, bz, wide - 0.1, Math.max(0.2, height - high - 0.05), deep * 0.9, wall.ry);
    }
    wallBox(builder, room, wall, along, 0.03, 0, open, high, 0.06, SOOT_BACK); // the sooted back
    for (const side of [-1, 1])
      wallBox(builder, room, wall, along + side * (open / 2 - 0.03), deep / 2, 0, 0.06, high - 0.02, deep - 0.02, SOOT_CHEEK); // its sooted cheeks
    wallBox(builder, room, wall, along, deep / 2 + 0.25, -0.04, wide + 0.5, 0.06, deep + 0.5, dim(stone, 0.72)); // the hearthstone
    for (const side of [-1, 1]) {
      const [x, z] = onWall(wall, along + side * 0.32, 0.3);
      put(room.B.metal, room, x, 0, z, 0.05, 0.22, 0.42, IRON, wall.ry);
    }
    for (let i = 0; i < 3; i++) {
      const [x, z] = onWall(wall, along + 0.36 - 0.06 * i, 0.28 + 0.03 * i); // each log lies from here back along the wall
      shape(
        room.B.wood,
        room,
        unitShapes.cyl,
        dim(C(LOGS), 0.7 + 0.15 * i),
        x,
        0.14 + i * 0.09,
        z,
        0.12,
        0.72,
        0.12,
        wall.ry + 0.2 * i,
        0,
        Math.PI / 2,
      );
    }
    const [fx, fz] = onWall(wall, along, 0.3);
    const [emitX, emitZ] = onWall(wall, along, Math.max(0.45, deep * 0.72));
    const [mouthX, mouthZ] = onWall(wall, along, deep + LIGHT_BEFORE); // its light stands before its mouth, or its back would be burnt out to white
    const firePower = options.light ?? 0.9;
    room.lamps.push({
      x: room.O.x + emitX,
      y: 0.46,
      z: room.O.z + emitZ,
      r: 1.0,
      g: 0.56,
      b: 0.22,
      power: firePower * 1.9,
      range: 9.8,
    });
    room.fireboxes.push({ x: room.O.x + fx, z: room.O.z + fz, ux: wall.ux, uz: wall.uz, halfWidth: open / 2, depth: deep, top: high });
    addSite({
      space: room.id,
      type: 'fire',
      x: room.O.x + fx,
      y: 0.3,
      z: room.O.z + fz,
      rate: 5,
      size: options.fire ?? 0.32,
      hot: 1,
      soot: 0.15,
      lift: LIGHT_LIFT,
      out: [mouthX - fx, mouthZ - fz],
      light: firePower,
    });
    const [bx, bz] = onWall(wall, along, deep / 2 + 0.1);
    bar(room, bx, bz, wide / 2 + 0.1, deep / 2 + 0.2, wall.ry);
    return { y: high + 0.2, d: deep + 0.08 };
  }

  /**
   * A plain hearth of a farm or an inn, its back to a wall: two piers under a beam, a low breast over them, a slab before it, and
   * embers with a flame that lights the room.
   * @param {object} room - The room.
   * @param {number} x - Where its back stands, metres in the room's frame; `z` likewise.
   * @param {number} z
   * @param {number} [yaw=0] - Its turn, radians: at 0 it opens to +z.
   * @param {object} [o]
   * @param {number} [o.wide=1.6] - Between the piers' outer sides, metres; `high` 1.2 up to the beam, `breast` 1.55 from there up.
   * @param {number} [o.y=0] - The floor it stands on.
   * @param {boolean} [o.lit=true] - Whether it burns; `light` its light in units of a small fire (1.25), `tint` its flame's colour.
   * @param {{ stone?: number, slab?: number, back?: number, beam?: number, embers?: number, ash?: number }} [o.tones] - Its colours,
   * sRGB hex.
   */
  function plainHearth(room, x, z, yaw = 0, { wide = 1.6, high = 1.2, breast = 1.55, y = 0, lit = true, light = 1.25, tint, tones } = {}) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      at = (along, up, out) => [x + along * cos + out * sin, y + up, z - along * sin + out * cos],
      { stone, slab, back, beam, embers, ash } = { ...PLAIN, ...tones },
      masonry = C(stone);
    put(room.B.stone, room, ...at(0, 0, 0.42), wide + 0.35, 0.1, 0.9, C(slab), yaw);
    for (const side of [-1, 1]) put(room.B.stone, room, ...at(side * (wide / 2 - 0.14), 0.1, 0.36), 0.28, high, 0.68, masonry, yaw);
    put(room.B.stone, room, ...at(0, 0.1, 0.14), wide - 0.3, high, 0.22, C(back), yaw);
    put(room.B.wood, room, ...at(0, high + 0.08, 0.4), wide + 0.16, 0.16, 0.74, C(beam), yaw);
    put(room.B.stone, room, ...at(0, high + 0.24, 0.34), wide - 0.1, breast, 0.62, masonry, yaw);
    shape(room.B.stone, room, unitShapes.sph, C(lit ? embers : ash), ...at(0, 0.2, 0.44), wide * 0.42, 0.16, 0.36);
    if (lit) flame(room, ...at(0, 0.36, 0.44), 0.2, light, { tint: tint ?? PLAIN_FLAME });
    const [middleX, , middleZ] = at(0, 0, 0.42),
      along = wide / 2 + 0.1;
    bar(room, middleX, middleZ, Math.abs(cos) * along + Math.abs(sin) * 0.48, Math.abs(sin) * along + Math.abs(cos) * 0.48);
  }

  return { hearth, plainHearth };
}
