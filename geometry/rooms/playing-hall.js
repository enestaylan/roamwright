/**
 * A hall or a yard to play in: a court's floor with the lines of one game or of several over each other, the hoops or the net it is played at, bars up a
 * wall and a stand for those who look on.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { playingHall } from 'roamwright/geometry/rooms/playing-hall.js';
 *
 * const room = startRoom('sports', { x: 0, z: 0 });
 * const { rings, seats } = playingHall(room, { games: ['basketball', 'volleyball', 'badminton'], stand: { rows: 5 }, bars: 8 }); // a school's
 * playingHall(room, { games: ['tennis'], net: { thing: 'tennisNet' }, hoops: null, floor: 0x9a5a3c, around: 5 }); // a clay court out of doors
 * playingHall(room, { games: [{ long: 14, wide: 14, lines: [{ ring: [0, 0], radius: 5 }] }], hoops: null, stand: { rows: 3 }, floor: 0xb49a6c }); // a ring to wrestle in
 * ```
 *
 * The court lies along x, its middle where it is told; the stand is behind it, at -z, and looks to it; the wall bars are before it, at +z.
 *
 * @level place
 * @need a sports hall, a playing field or a ring to fight in, with its lines, hoops, net and a stand
 * @module
 */
import { Vector3 } from 'three';
import { courtPlan } from '../props/court-lines.js';
import { furnish } from './furnish.js';
import { tieredHall } from './tiered-hall.js';

const LAYER = 0.002, // metres one game's paint lies over another's
  PAINT = 0.01; // metres the first lies over the floor

/**
 * Lays the hall in a room.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {object} [told]
 * @param {Array<string | object>} [told.games=['basketball']] The courts, as `courtLines` takes them, the first the one the floor is laid out for.
 * @param {number[]} [told.colors] The lines of each, 0xrrggbb.
 * @param {number | null} [told.floor=0xb98a58] The floor's color; null where one lies there already.
 * @param {number | null} [told.key=null] The color its boxes are filled with.
 * @param {number} [told.around=2] Metres of floor past the lines.
 * @param {{ thing?: string, off?: number } | null} [told.hoops] One at each end: a thing with a part `hoop`, `wallHoop` unless told, `off` metres behind the
 *   end line (by its `reach`, so that the ring hangs 1.575 m within the line), and its words; null for none.
 * @param {{ thing?: string } | null} [told.net] What stands across the middle, `volleyballNet` or another, with its words; null for none.
 * @param {object | null} [told.stand] A stand behind the court, by the words of `tieredHall`, `openStand` unless it says another `kind`; `off` metres past the floor.
 * @param {number} [told.bars=0] How many bays of wall bars stand before the court.
 * @param {number} [told.x=0] The court's middle in the room, metres; `z` likewise.
 * @param {number} [told.z=0]
 * @param {number} [told.seed=1]
 * @returns {{ rings: Vector3[], seats: object[], heightAt: (x: number, z: number) => number, long: number, wide: number }} The rings' middles in the world,
 *   the seats and the floor's height as `tieredHall` gives them, and how far the floor goes along x and along z, metres.
 */
export function playingHall(
  room,
  {
    games = ['basketball'],
    colors = [0xf2efe6, 0x2f5f9a, 0x3f7a4a, 0xd9b24a],
    floor = 0xb98a58,
    key = null,
    around = 2,
    hoops = {},
    net = null,
    stand = null,
    bars = 0,
    x = 0,
    z = 0,
    seed = 1,
  } = {},
) {
  const { long, wide } = courtPlan(games[0]),
    rings = [];
  games.forEach((court, i) =>
    furnish(room, 'courtLines', {
      x,
      z,
      seed,
      court,
      color: colors[i % colors.length],
      over: PAINT + i * LAYER,
      ...(i ? {} : { floor, around, key }),
      bars: false,
    }),
  );
  if (hoops) {
    const { thing = 'wallHoop', off = around, ...words } = hoops;
    for (const side of [-1, 1]) {
      // the board's face 1.2 m within the end line, as the game has it
      const { hoop } = furnish(room, thing, {
        x: x + side * (long / 2 + off),
        z,
        yaw: (-side * Math.PI) / 2,
        seed: seed + side,
        reach: off + 1.2,
        ...words,
      });
      rings.push(new Vector3().setFromMatrixPosition(hoop.ring.at));
    }
  }
  if (net) {
    const { thing = 'volleyballNet', ...words } = net;
    furnish(room, thing, { x, z, yaw: Math.PI / 2, seed: seed + 2, ...words });
  }
  if (bars) furnish(room, 'wallBars', { x, z: z + wide / 2 + around, yaw: Math.PI, bays: bars, seed: seed + 3 });
  if (!stand) return { rings, seats: [], heightAt: () => 0, long: long + around * 2, wide: wide + around * 2 };
  const { off = 0, ...rows } = stand,
    { seats, heightAt } = tieredHall(room, {
      kind: 'openStand',
      wide: long * 0.8,
      stage: null,
      boards: null,
      seed: seed + 4,
      ...rows,
      x: x + (rows.x ?? 0),
      z: z - wide / 2 - around - off,
    });
  return { rings, seats, heightAt, long: long + around * 2, wide: wide + around * 2 };
}
