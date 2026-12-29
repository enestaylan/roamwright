/**
 * What is left of a poor household's room once it has been searched: a pallet slit and its straw spilled, the blanket dragged off,
 * the chest thrown open and its clothes pulled out, the table or its stool knocked over, a jug broken, a cloak still on its peg; and a
 * door kicked from its hinges that lies on the boards. For a sacked town, a raid, a flight. It stands apart from the room kit, so that
 * only a room that was searched loads it.
 *
 * ```js
 * const { fallenDoor } = createRoomRansacked({ kit: createRoomKit() });
 * fallenDoor(room, 0, 1);
 * ```
 *
 * @level place
 * @need a poor room that has been searched, its chest thrown open and its door kicked in
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { furnish } from './furnish.js';

/** Its colours, sRGB hex: a world gives those of its own that differ. */
export const RANSACKED_TONES = Object.freeze({
  bed: 0x5a4632, // the pallet's boards
  straw: 0x8a7a52,
  wool: [0x5a4a3a, 0x4a4e44, 0x6a4e3a], // the blanket and the cloak, one of these to a room
  chest: 0x4a3626,
  lid: 0x3e2c1e,
  clothes: [0x7a6a52, 0x5a4a5a, 0x8a7a62],
  furniture: 0x4e3a28,
  jug: 0x7a5a3a,
  door: 0x4a3626,
});
const BOWL = [0.36, 0.28, 0.2], // linear
  SHERDS = [0.48, 0.32, 0.2],
  BAG = [0.42, 0.34, 0.24];

/**
 * Makes the builders of a searched room.
 *
 * @param {object} options
 * @param {object} options.kit The room kit (`createRoomKit`) whose pegs they take.
 * @param {object} [options.shapes] The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] The world's seeded hash (`createHash`).
 * @param {Partial<typeof RANSACKED_TONES>} [options.tones] The world's own colours beside {@link RANSACKED_TONES}.
 * @returns {{ fallenDoor: Function, searchedHousehold: Function }}
 */
export function createRoomRansacked({ kit, shapes = createUnitShapes(), hash = createHash(), tones }) {
  const colours = { ...RANSACKED_TONES, ...tones },
    { put, shape } = kit;

  /**
   * A plank door flat on the floor, one of its planks sprung and some broken short.
   * @param {object} room The room.
   * @param {number} x Its middle, metres in the room's frame; `z` likewise.
   * @param {number} z
   * @param {number} [turn=0] Radians: at 0 it lies along z.
   * @param {number} [seed=0] Whose door it is: which of its planks are broken, and their shades.
   */
  function fallenDoor(room, x, z, turn = 0, seed = 0) {
    const wood = C(colours.door),
      planks = 5,
      sprung = 2;
    for (let i = 0; i < planks; i++) {
      const s = -0.36 + i * 0.18,
        k = hash(i, seed, 9903),
        [lift, tilt] = i === sprung ? [0.03, 0.04] : [0, 0],
        long = 2.0 - (k > 0.7 ? 0.5 : 0);
      put(
        room.B.wood,
        room,
        x + Math.cos(turn) * s,
        0.02 + lift,
        z - Math.sin(turn) * s,
        0.17,
        0.04,
        long,
        dim(wood, 0.8 + 0.3 * k),
        turn,
        tilt,
      );
    }
    for (const v of [-0.6, 0.6]) {
      const [battenX, battenZ] = [x - Math.sin(turn) * v, z - Math.cos(turn) * v];
      put(room.B.wood, room, battenX, 0.06, battenZ, 0.95, 0.04, 0.12, dim(wood, 0.7), turn + Math.PI / 2);
    }
  }

  /**
   * A household's things thrown about a room that lies along x with its door in one long wall: the pallet and the chest stand against
   * the wall over from it, the pegs in the wall at its lesser x.
   *
   * @param {object} room The room.
   * @param {object} bay Where in the room's frame, metres: the whole of it for a room of one household, or one of many cells.
   * @param {number} bay.lo The lesser x of its floor; `hi` the greater. At least 3 m between them.
   * @param {number} bay.hi
   * @param {number} bay.near How far from z = 0 the wall with the door stands.
   * @param {number} [bay.deep=2.8] From there to the wall over from it.
   * @param {1|-1} [bay.side=1] Whether it lies to +z or to -z.
   * @param {number} [bay.seed=0] Whose it is: how their things lie.
   */
  function searchedHousehold(room, { lo: least, hi: most, near, deep = 2.8, side = 1, seed = 0 }) {
    const { wood, cloth } = room.B,
      chance = n => hash(seed, n, 9910),
      middle = (least + most) / 2,
      wide = most - least,
      spot = (u, v) => [middle + u, side * (near + v)], // u metres along from its middle, v in from the door's wall
      bedAt = (chance(1) < 0.5 ? -1 : 1) * (wide / 2 - 1.15),
      wool = C(colours.wool[Math.floor(chance(2) * colours.wool.length) % colours.wool.length]),
      straw = C(colours.straw),
      oak = C(colours.furniture);

    const [bedX, bedZ] = spot(bedAt, deep - 0.5);
    put(wood, room, bedX, 0, bedZ, 1.95, 0.12, 0.85, C(colours.bed));
    put(cloth, room, bedX, 0.12, bedZ, 1.85, 0.14, 0.78, dim(straw, 0.9 + 0.1 * chance(3)), chance(4) * 0.12);
    put(cloth, room, bedX + 0.3, 0.26, bedZ - side * 0.05, 1.1, 0.03, 0.82, wool, 0.2 + chance(5) * 0.4, 0.05);
    for (let i = 0; i < 6; i++) {
      const [x, z] = spot(bedAt + (chance(10 + i) - 0.5) * 2.2, deep - 1.2 - chance(20 + i) * 0.6);
      shape(cloth, room, shapes.sph, straw, x, 0, z, 0.3 + 0.2 * chance(30 + i), 0.05, 0.22, chance(40 + i) * 3);
    }
    // the blanket dragged towards the door
    const [dragX, dragZ] = spot(-bedAt * 0.4, 1.3);
    put(cloth, room, dragX, 0.005, dragZ, 1.0, 0.025, 0.7, dim(wool, 0.9), chance(6) * 3);

    // the chest at the end away from the pallet
    const end = -bedAt / Math.abs(bedAt),
      chestAt = end * (wide / 2 - 0.62),
      [chestX, chestZ] = spot(chestAt, deep - 0.6);
    put(wood, room, chestX, 0, chestZ, 0.55, 0.45, 0.8, C(colours.chest), Math.PI / 2);
    put(wood, room, chestX - end * 0.32, 0.4, chestZ, 0.05, 0.55, 0.82, C(colours.lid), 0, 0, end * 0.35);
    for (const [i, tone] of colours.clothes.entries()) {
      const [x, z] = spot(chestAt - end * (0.5 + i * 0.3), deep - 0.9 + i * 0.2);
      put(cloth, room, x, 0.005 + i * 0.01, z, 0.5, 0.02, 0.4, C(tone), chance(50 + i) * 3);
    }

    const tableAt = -bedAt * 0.15,
      [tableX, tableZ] = spot(tableAt, 1.1),
      turn = chance(8) * 0.4;
    if (chance(7) < 0.5) {
      furnish(room, 'table', { x: tableX, z: tableZ, yaw: turn, wide: 0.8, deep: 0.55, high: 0.72, wood: colours.furniture });
      furnish(room, 'jug', { x: tableX + 0.15, y: 0.72, z: tableZ, color: colours.jug });
      shape(wood, room, shapes.cyl16, BOWL, tableX - 0.18, 0.72, tableZ + 0.05, 0.24, 0.05, 0.24);
      const [x, z] = spot(tableAt + 0.7, 1.5); // the stool on its side
      shape(wood, room, shapes.cyl, oak, x, 0.17, z, 0.34, 0.04, 0.34, 0, Math.PI / 2);
      for (let i = 0; i < 3; i++)
        shape(wood, room, shapes.cyl6, oak, x + 0.04, 0.17, z - 0.12 + i * 0.12, 0.035, 0.44, 0.035, 0, 0, -Math.PI / 2 + 0.1 * (i - 1));
    } else {
      // the table on its side, its top towards the door and its legs out
      put(wood, room, tableX, 0, tableZ, 0.8, 0.55, 0.05, oak, turn);
      for (const s of [-0.32, 0.32])
        for (const h of [0.08, 0.47]) put(wood, room, tableX + s, h, tableZ - side * 0.36, 0.05, 0.05, 0.7, dim(oak, 0.9), turn);
      const [stoolX, stoolZ] = spot(tableAt - 0.7, 1.6);
      furnish(room, 'stool', { x: stoolX, z: stoolZ, wood: colours.furniture });
      const [x, z] = spot(tableAt + 0.3, 0.6);
      for (let i = 0; i < 4; i++) {
        const [sherdX, sherdZ] = [x + (chance(60 + i) - 0.5) * 0.4, z + (chance(70 + i) - 0.5) * 0.3];
        shape(cloth, room, shapes.sph, SHERDS, sherdX, 0, sherdZ, 0.12, 0.05, 0.09, i);
      }
    }

    const [pegX, cloakZ] = spot(least - middle + 0.12, 1.4),
      [, pegZ] = spot(0, 0.9);
    furnish(room, 'wallPegs', {
      x: pegX,
      y: 1.7,
      z: (pegZ + cloakZ) / 2,
      yaw: Math.PI / 2,
      count: 3,
      wood: colours.furniture,
      cloak: { cloth: wool },
    });
    furnish(room, 'bundle', { x: pegX + 0.3, z: cloakZ + side * 0.45, yaw: 0.9, size: 0.6, cloth: BAG });
  }

  return { fallenDoor, searchedHousehold };
}
