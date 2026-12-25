/**
 * A hall hewn out of rock that stands in columns: wherever `openAt` says there is room over the floor the columns are cut away, their ends
 * broken overhead and worn level underfoot. `createRoomHewn` cuts a passage out of plain rock instead.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { hewnHall } from 'roamwright/geometry/rooms/hewn-hall.js';
 *
 * const room = startRoom('vault', { x: 0, z: 0 });
 * // a vault 12 m across and 8 m high, 30 m long
 * const openAt = (x, z) => (Math.abs(x) < 6 && Math.abs(z) < 15 ? 8 * (1 - 0.5 * (x / 6) ** 2) : 0);
 * hewnHall(room, { openAt, area: { x0: -9, x1: 9, z0: -18, z1: 18 }, roof: 11, rock: 0x4a4c52 });
 * ```
 *
 * @level part
 * @need a hall or a cave hewn out of columns of rock
 * @module
 */
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { columnRock, jointedEnds } from '../land/column-rock.js';
import { C } from '../builder/primitives.js';

const LOOKS = [0.4, 1.3, 2.2]; // metres before a face from where it may be seen, through a break in its neighbour too

/**
 * Hews a hall into a room's rock.
 *
 * @param {object} room The room being built (`startRoom`).
 * @param {object} options
 * @param {(x: number, z: number) => number} options.openAt How high the hall is over a point of its floor, metres; 0 where rock stands.
 * @param {{ x0: number, x1: number, z0: number, z1: number }} options.area The rock the hall is in, in the room's frame.
 * @param {number} options.roof How high the rock is built, metres: over the hall's highest place.
 * @param {(x: number, z: number) => number} [options.fallen] How high fallen rock lies there; none, if not said.
 * @param {(x: number, z: number) => number} [options.trodden] How worn the floor is there by feet, 0 to 1; not at all, if not said.
 * @param {number} [options.wide=1.05] How far apart the columns stand, metres.
 * @param {number | number[]} [options.rock=0x515156] Its colour.
 * @param {number} [options.seed=31]
 * @returns {{ triangles: number }} How many triangles of it are seen, and so kept.
 */
export function hewnHall(room, { openAt, area, roof, fallen = null, trodden = null, wide = 1.05, rock: tone = 0x515156, seed = 31 }) {
  const hash = createHash(seed),
    broken = jointedEnds({ ledge: 1.6, bundle: 3.4, uneven: 0.35, seed }),
    [red, green, blue] = C(tone),
    { position, normal, rock } = columnRock({
      area,
      y0: -1.4,
      y1: roof,
      within: (x, y, z) => y < (fallen?.(x, z) ?? 0) || y > openAt(x, z),
      spacing: wide,
      // the floor's columns are cut off level and worn; those overhead are broken at their joints, and hang
      ends(x, z, y, isTop) {
        if (!isTop) return broken(x, z, y, false);
        if (y > roof - 2) return y; // rock all the way up
        return fallen?.(x, z) > 0.3 ? broken(x, z, y, true) : Math.min(y, 0.02 * hash(x * 9, z * 9, 912));
      },
      rise: 0.6,
      least: 0.3,
      gap: 0.4,
      drum: 3,
      rough: 0.03,
      chip: 0.05,
      tilt: 0.07,
      random: mulberry32(seed * 29 + 14),
    }),
    // what looks into the hall, or stands near it; nobody sees the rest from behind
    seen = t => {
      const at = k => (position[t * 9 + k] + position[t * 9 + 3 + k] + position[t * 9 + 6 + k]) / 3;
      return LOOKS.some(ahead => {
        const [x, y, z] = [0, 1, 2].map(k => at(k) + (ahead * normal[t * 12 + k]) / 127),
          high = openAt(x, z);
        return high > 0 && y > -1 && y < high + 2;
      });
    },
    { plaster } = room.B; // the room kit's plain mottled ground: the cracks its rock is drawn with take no heed of a column's faces
  let triangles = 0;
  for (let t = 0; t < position.length / 9; t++) {
    if (!seen(t)) continue;
    triangles++;
    for (let i = t * 3; i < t * 3 + 3; i++) {
      const [x, y, z] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
        worn = trodden && rock[i * 4 + 3] === 255 && y < 0.3 ? 1.35 * trodden(x, z) : 0,
        shade = (0.82 + 0.36 * (rock[i * 4 + 2] / 255)) * (1 + 0.3 * worn);
      plaster.raw(
        room.O.x + x,
        y,
        room.O.z + z,
        normal[i * 4] / 127,
        normal[i * 4 + 1] / 127,
        normal[i * 4 + 2] / 127,
        red * shade,
        green * shade,
        blue * shade,
      );
    }
  }
  return { triangles };
}

/**
 * Rock without a chink behind a hewn hall, so that no gap between two columns looks out: its floor, its roof and its walls, but for `open` ends.
 *
 * @param {object} room The room being built.
 * @param {object} options
 * @param {{ x0: number, x1: number, z0: number, z1: number }} options.area The rock's area, as `hewnHall` was told.
 * @param {number} options.roof As `hewnHall` was told.
 * @param {{ north?: object, south?: object }} [options.open] An end that is open: `{ half, high }`, the way out through it, metres.
 * @param {number | number[]} [options.dark=0x303034] Its colour.
 */
export function rockBehind(room, { area: { x0, x1, z0, z1 }, roof, open = {}, dark = 0x303034 }) {
  const color = C(dark),
    [middleX, middleZ, wide, long] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 2, z1 - z0 + 2],
    put = (x, y, z, broad, tall, deep) => room.B.plaster.box(room.O.x + x, y, room.O.z + z, broad, tall, deep, color);
  for (const y of [-2.6, roof - 0.5]) put(middleX, y, middleZ, wide, 1, long);
  for (const x of [x0 - 0.5, x1 + 0.5]) put(x, -2, middleZ, 1, roof + 3, long);
  for (const [z, way] of [
    [z0 - 1, open.north],
    [z1 + 0.2, open.south],
  ]) {
    // prettier-ignore
    if (!way) {
      put(middleX, -2, z, wide, roof + 3, 1);
      continue;
    }
    for (const [from, to] of [[middleX - wide / 2, -way.half], [way.half, middleX + wide / 2]]) put((from + to) / 2, -2, z, to - from, roof + 3, 1); // prettier-ignore
    put(0, way.high, z, way.half * 2 + 1, roof - way.high + 1, 1);
  }
}
