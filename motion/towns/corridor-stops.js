/**
 * Where those stop for a moment who only go along a corridor: by the wall, one alone with a telephone or two who talk, spread over its ways and away from the door.
 * On a storey with one stair they give whoever comes up it somewhere to go.
 *
 * ```js
 * import { corridorStops } from 'roamwright/motion/towns/corridor-stops.js';
 *
 * const ways = [{ line: [[0, 0], [24, 0]], width: 2.4 }];
 * const stays = corridorStops({ ways, from: { x: 0, z: 0 }, many: 6 }); // `stays` of `createPlacePeople`
 * ```
 *
 * @level place
 * @need people who stop in a corridor to talk or to look at a telephone, away from its stair
 * @module
 */
import { isOpenBetween } from './open-between.js';

const EVERY = 1.7, // metres from one possible stop to the next,
  NEAR = [4.5, 2], // how far from the door they begin, and how far where the corridor is too short for that,
  WALL = 0.42, // metres from the edge of the way at which they stand,
  FACES = 0.4, // half the way between two who talk
  ALONE = 0.4; // the share of the stops for one person

const isFar = (x, z, from, near) => Math.hypot(x - from.x, z - from.z) > near;

// Every place along the ways that has room for two beside each other.
function placesAlong(ways, from, near, isFree) {
  const places = [];
  for (const { line, width = 1.6 } of ways)
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
        long = Math.hypot(bx - ax, bz - az),
        [ux, uz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)],
        aside = Math.max(0.35, width / 2 - WALL);
      for (let along = EVERY / 2, side = places.length % 2 ? 1 : -1; along < long; along += EVERY, side = -side) {
        const [x, z] = [ax + ux * along - uz * side * aside, az + uz * along + ux * side * aside],
          own = { x: ax + ux * along, z: az + uz * along },
          ends = [-FACES, FACES].map(by => [x + ux * by, z + uz * by]);
        if (isFar(x, z, from, near) && ends.every(([u, v]) => isFree(u, v) && isOpenBetween(own, { x: u, z: v }, isFree)))
          places.push({ x, z, ends, way: [own.x, own.z], out: Math.atan2(uz * side, -ux * side) });
      }
    }
  return places;
}

/**
 * @param {object} o
 * @param {{ line: number[][], width?: number }[]} o.ways The corridor's ways, `[x, z]` in metres.
 * @param {{ x: number, z: number }} o.from The door or stair they come by.
 * @param {number} o.many How many people go along there.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether somebody can stand at a place, with room to each side. It is asked all the way from the corridor's middle, so that nobody stops behind a net or a pane.
 * @returns {object[]} `stays` for `createPlacePeople`, no more than there is room for: `spots`, how they `rest`, what they are `at` and for how many `minutes`.
 */
export function corridorStops({ ways, from, many, isFree = () => true }) {
  const places = NEAR.map(near => placesAlong(ways, from, near, isFree)).find(({ length }) => length) ?? [],
    wanted = Math.min(places.length, Math.ceil(many * 0.8));
  return Array.from({ length: wanted }, (_, i) => {
    const { x, z, ends, way, out } = places[Math.floor(((i + 0.5) * places.length) / wanted)],
      isAlone = (i * 0.618034) % 1 < ALONE,
      common = { minutes: [0.3, 1.6], busy: 0.15, roofed: true, by: [way] };
    if (isAlone) return { ...common, spots: [{ x, z, yaw: out }], rest: 'phone', at: { phone: 1 } };
    const [[ax, az], [bx, bz]] = ends,
      yaw = Math.atan2(bx - ax, bz - az);
    return { ...common, spots: [{ x: ax, z: az, yaw }, { x: bx, z: bz, yaw: yaw + Math.PI }], rest: 'talk', at: { chat: 1 } }; // prettier-ignore
  });
}
