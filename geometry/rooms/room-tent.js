/**
 * The inside of a tent as a room: a square marquee of canvas (the pavilion of `prop-tents.js`) with its door open to +z, poles at
 * its corners and in the middle, ropes from them up to the peak, trodden earth that runs on outside the door, a rug and two hanging
 * lamps. It is pitched in a room just started (`startRoom` of `room-frame.js`) and hands back what the room's finish asks of a
 * shell, so that a world only lays the furniture. It stands apart from the room kit, so that only a room that is a tent loads it.
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   houses = createHouseKit({ shapes }),
 *   kit = createRoomKit(),
 *   { propPavilion: pavilion } = createProps({ houseKit: houses, shapes, vnoise: createNoise(1).vnoise, hash: createHash(1) });
 * const { pitchTent } = createRoomTent({ kit, houses, pavilion });
 * const inside = pitchTent(kit.startRoom('tent', { x: 0, z: 0 }), mulberry32(3), { side: 9, depth: 8 });
 * ```
 *
 * @level place
 * @need the inside of a tent, to walk into
 * @module
 */
import { C, createUnitShapes, stick } from '../builder/primitives.js';
import { furnish } from './furnish.js';

const DOOR = { wide: 2.2, high: 2.3 }, // metres: the way in through the canvas, inside the pavilion's flaps
  CLOTH_BAR = 0.18, // metres: half the depth a wall of cloth bars
  LAMP_FOOT = 2.11, // metres over the floor
  HEADROOM = 0.2; // metres a flyer keeps under the eaves

/**
 * Makes the builder of tents to go into.
 *
 * @param {object} options
 * @param {object} options.kit The room kit (`createRoomKit`) whose rug and lamps it takes.
 * @param {{ kitNew: Function, kitAt: Function }} options.houses The house kit (`createHouseKit`) the canvas is sewn in.
 * @param {Function} options.pavilion `propPavilion` of the world's props (`createProps`, `createTentProps`).
 * @param {object} [options.shapes] The unit shapes (`createUnitShapes`).
 * @returns {{ pitchTent: Function }}
 */
export function createRoomTent({ kit, houses, pavilion, shapes = createUnitShapes() }) {
  /**
   * Pitches a tent round a room's middle. The canvas and the poles become the room's cloth and timber, so it goes up before
   * anything is laid in the room.
   *
   * @param {object} room The room, just started.
   * @param {() => number} random Its random stream.
   * @param {object} [tent] Metres, and colours in sRGB hex.
   * @param {number} [tent.side=7.4] Its width, along x; `depth` 7.4 along z.
   * @param {number} [tent.eaves=2.75] The height of its walls; `peak` 4.6 of its middle.
   * @param {number} [tent.roof=0x7b634b] Its canvas; `wall` that of its walls.
   * @param {number} [tent.pole=0x573f2c] Its poles; `rope` its ropes.
   * @param {{ tone?: number, beside?: number, behind?: number, before?: number }} [tent.earth] The ground it stands on, and how far
   * that goes on outside.
   * @param {{ w?: number, d?: number, tone?: number, border?: number } | null} [tent.rug] The most the rug measures, and its
   * colours; null for bare earth.
   * @param {Array<[number, number]>} [tent.lamps] The hanging lamps: how far out from the middle, as a share of half its width, and
   * metres along z.
   * @returns {{ half: [number, number], doorway: [number, number], linen: boolean, indoor: number, bx: number, bz: number,
   * ceiling: () => number, spawn: object }} `half` its width and depth, `doorway` the middle of its door, and what `finishRoom`
   * takes of a shell.
   */
  function pitchTent(room, random, tent = {}) {
    const { side = 7.4, depth = 7.4, eaves = 2.75, peak = 4.6, roof = 0x7b634b, wall = 0xb5a486, pole = 0x573f2c, rope = 0xb89f79 } = tent,
      { tone: earth = 0xae9067, beside = 9, behind = 8, before = 16 } = tent.earth ?? {},
      lamps = tent.lamps ?? [
        [-0.42, -0.2],
        [0.42, 0.4],
      ],
      hx = side / 2,
      hz = depth / 2,
      timber = C(pole),
      hemp = C(rope),
      origin = room.O,
      sewn = houses.kitNew();
    sewn.trim = sewn.wood;
    const marquee = (builders, rng) => pavilion(builders, rng, Math.max(side, depth), eaves, peak, { roof, wall, open: true });
    houses.kitAt(sewn, origin.x, 0, origin.z, 0, false, marquee, random);
    room.B.cloth = sewn.cloth;
    room.B.wood = sewn.wood;
    kit.put(room.B.stone, room, 0, -0.16, (before - behind) / 2, side + 2 * beside, 0.16, depth + behind + before, C(earth));
    if (tent.rug !== null) {
      const { w = 4.6, d = 4.4, tone = 0x753c2b, border = 0x453528 } = tent.rug ?? {};
      furnish(room, 'rug', { z: -0.3, wide: Math.min(side - 1.4, w), deep: Math.min(depth - 1.8, d), cloth: tone, border });
    }

    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const [x, z] = [sx * (hx - 0.2), sz * (hz - 0.2)];
        kit.shape(room.B.wood, room, shapes.cyl6, timber, x, 0, z, 0.11, eaves, 0.11);
        stick(room.B.wood, [origin.x + x, eaves - 0.15, origin.z + z], [origin.x, peak - 0.35, origin.z], 0.035, hemp);
      }
    kit.shape(room.B.wood, room, shapes.cyl6, timber, 0, 0, -0.2, 0.14, peak - 0.1, 0.14);
    kit.barRound(room, 0, -0.2, 0.16);

    const post = DOOR.wide / 2;
    for (const s of [-1, 1]) {
      kit.bar(room, s * ((hx + post) / 2), hz, (hx - post) / 2, CLOTH_BAR);
      kit.bar(room, s * hx, 0, CLOTH_BAR, hz);
    }
    kit.bar(room, 0, -hz, hx, CLOTH_BAR);
    for (const [out, along] of lamps) kit.lamp(room, 'hangingLamp', { x: out * hx, y: LAMP_FOOT, z: along, ceiling: peak - 0.9 });
    room.maxTopY = peak;
    room.windows.push({ x: origin.x, y: 1.2, z: origin.z + hz, w: DOOR.wide, h: DOOR.high, nx: 0, ny: 0, nz: -1, weight: 1 }); // the day comes in at the door
    return {
      half: [hx, hz],
      doorway: [0, hz],
      linen: true,
      indoor: 0.48,
      bx: hx - 0.22,
      bz: hz - 0.22,
      ceiling: () => eaves - HEADROOM,
      spawn: { x: 0, z: hz - 1.4, yaw: 0, pitch: -0.1 },
    };
  }

  return { pitchTent };
}
