/**
 * What stands in the streets of a quarter whose ground is the world's own: what a world puts there row by row, and lanterns on the walls of its houses, as
 * the fittings and pieces `createCityQuarterView` draws. The sister of `planFittings`, which furnishes a plan of streets with kerbs. Worker-safe.
 *
 * ```js
 * const { items, pieces } = placeThings([{ kind: 'crate', x: 2, z: 1 }], { heightAt: groundAt, random: mulberry32(3) });
 * ```
 *
 * @level place
 * @need pots, crates, brooms and lanterns at the doors of a street's houses
 * @module
 */

import { nearestOnLine, placesAlong } from '../../math/plane/along-line.js';

const TILE = 40, // metres a side of what is drawn or left out at once
  LEAST_WALL = 3, // metres of a front that bears a lantern
  CORNER = 0.35; // and how far from its end it hangs

/**
 * @param {object[]} rows Things as `buildFitting` takes them, by `kind`, `x` and `z`, with `yaw`, the way they look, radians; `y` is the ground's unless given.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres. @param {() => number} o.random Seeded random numbers.
 * @param {string} [o.kind='fittings'] What the squares are called: `small` for what is seen from near by only and made as one comes. @param {number} [o.tile=40] The side of a square,
 *   metres. @param {number} [o.first=0] The number of the first, where others have been counted before.
 * @returns {{ items: object[], pieces: object[] }} The things as fittings, and the squares they are drawn by.
 */
export function placeThings(rows, { heightAt, random, kind = 'fittings', tile = TILE, first = 0 }) {
  const tiles = new Map(),
    items = rows.map(({ yaw = 0, ...row }) => {
      const at = `${Math.floor(row.x / tile)},${Math.floor(row.z / tile)}`;
      if (!tiles.has(at)) tiles.set(at, first + tiles.size);
      // what a fitting looks out to is a quarter turn from the way along it
      return { y: heightAt(row.x, row.z), pick: random(), ax: Math.cos(yaw), az: -Math.sin(yaw), ...row, leg: tiles.get(at) };
    });
  return {
    items,
    pieces: [...tiles].map(([at, of]) => {
      const [i, j] = at.split(',').map(Number);
      return { kind, of, x: (i + 0.5) * tile, z: (j + 0.5) * tile, wide: tile };
    }),
  };
}

/**
 * Fittings in the reservation between two carriageways. Each looks across the first road, midway between the facing kerbs.
 * Leave openings and islands clear with `isFree`. For a wide lawn, `inset` limits the distance from the first kerb.
 * @param {{ line: number[][], width: number }} road The first centre line and carriageway width, metres.
 * @param {{ line: number[][], width: number }} opposite The road across the reservation.
 * @param {object} [o]
 * @param {object} [o.item] What stands there, as `buildFitting` takes it. A twin street lamp by default.
 * @param {number} [o.every=36] Metres between posts.
 * @param {number} [o.from=0] Metres from the start of the first road to the first post.
 * @param {number} [o.inset] At most this far into the median, metres.
 * @param {number} [o.room=0.25] Metres clear of either kerb.
 * @param {(x: number, z: number) => boolean} [o.isFree] True where a post may stand.
 * @returns {object[]} Rows for {@link placeThings}.
 */
export function medianFittings(
  road,
  opposite,
  { item = { kind: 'lamp', twin: true }, every = 36, from = 0, inset = Infinity, room = 0.25, isFree = () => true } = {},
) {
  if (!(every > 0)) throw new RangeError('medianFittings: spacing must be positive');
  const rows = [];
  for (const point of placesAlong(road.line, () => every, from)) {
    const other = nearestOnLine(opposite.line, point.x, point.z),
      gap = other.away - (road.width + opposite.width) / 2,
      back = Math.min(gap / 2, inset);
    if (back < room || !other.away) continue;
    const share = (road.width / 2 + back) / other.away,
      x = point.x + (other.x - point.x) * share,
      z = point.z + (other.z - point.z) * share;
    if (!isFree(x, z) || nearestOnLine(road.line, x, z).away < road.width / 2 + room) continue;
    rows.push({ ...item, x, z, yaw: Math.atan2(point.x - other.x, point.z - other.z) });
  }
  return rows;
}

/**
 * Lanterns on the houses' walls, one so many metres, each at a corner of a front where neither window nor bay is in its way.
 *
 * @param {object[]} houses As `planMappedQuarter` plans them. @param {object} o
 * @param {number} [o.every=17] Metres between two. @param {number} [o.up=3.9] How high they hang. @param {(x: number, z: number) => number} o.heightAt The ground's height.
 * @returns {object[]} Rows for {@link placeThings}.
 */
export function wallLanterns(houses, { every = 17, up = 3.9, heightAt }) {
  const hung = [];
  for (const { footprint, sides } of houses)
    footprint.forEach(([x0, z0], i) => {
      const [x1, z1] = footprint[(i + 1) % footprint.length],
        long = Math.hypot(x1 - x0, z1 - z0);
      if (sides[i] !== 'street' || long < LEAST_WALL) return;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
        [x, z] = [x0 + ux * CORNER, z0 + uz * CORNER];
      if (hung.some(other => Math.hypot(other.x - x, other.z - z) < every)) return;
      // the houses lie to the left of their sides, the street to the right
      hung.push({ kind: 'bracket', x, z, up, y: heightAt(x - uz * 0.5, z + ux * 0.5), out: [-uz, ux] });
    });
  return hung.map(({ out: [nx, nz], ...row }) => ({ ...row, yaw: Math.atan2(nx, nz) }));
}

/**
 * What may stand before a house, how often each against the others, how far its middle is from the wall (`out`, metres) and what else `buildFitting` is told of it; `count`
 * may be `[least, most]`. `by` puts it only before a `shop` or a `home`.
 */
export const DOORSTEP_KINDS = Object.freeze([
  { kind: 'pots', often: 6, out: 0.24, count: [1, 5] },
  { kind: 'pots', often: 1.5, out: 0.34, count: [1, 1], high: 0.42, leaves: 0.85, blooms: 0.15 },
  { kind: 'scooters', often: 3, out: 1, count: [1, 3], room: 1.4 },
  { kind: 'bowls', often: 1.6, out: 0.2 },
  { kind: 'stool', often: 1.6, out: 0.4 },
  { kind: 'bags', often: 1.8, out: 0.36, count: [1, 4] },
  { kind: 'demijohns', often: 1.2, out: 0.24, count: [1, 4] },
  { kind: 'crates', often: 1, out: 0.32, across: 2, high: 2 },
  { kind: 'board', often: 2.4, out: 0.75, by: 'shop' },
  { kind: 'rack', often: 2, out: 0.45, by: 'shop' },
  { kind: 'container', often: 0.5, out: 0.75, room: 1 },
  { kind: 'cones', often: 0.4, out: 1.3, count: [1, 2] },
]);

/**
 * Strews small things along the houses' fronts, as people leave them at their doors: no two alike side by side, none where something stands already or where the way
 * between the houses would be too narrow to pass.
 *
 * @param {object[]} houses As `planMappedQuarter` plans them. @param {object} o
 * @param {number} [o.every=4.5] Metres from one to the next, about. @param {object[]} [o.kinds=DOORSTEP_KINDS] @param {number} [o.passage=2.2] Metres that stay free before each.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether a place is free of houses. @param {{ x: number, z: number }[]} [o.others=[]] What stands there already.
 * @param {number} [o.apart=1.5] Metres kept from those. @param {() => number} o.random Seeded random numbers.
 * @returns {object[]} Rows for {@link placeThings}.
 */
export function doorsteps(
  houses,
  { every = 4.5, kinds = DOORSTEP_KINDS, passage = 2.2, isFree = () => true, others = [], apart = 1.5, random },
) {
  const taken = new Map(),
    key = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`,
    take = ({ x, z }) => (taken.get(key(x, z)) ?? taken.set(key(x, z), []).get(key(x, z))).push({ x, z }),
    isClear = (x, z, far) =>
      [-4, 0, 4].every(dx =>
        [-4, 0, 4].every(dz => !taken.get(key(x + dx, z + dz))?.some(other => Math.hypot(other.x - x, other.z - z) < far)),
      ),
    rows = [];
  others.forEach(take);
  let last = null;
  for (const { footprint, sides, trades } of houses)
    footprint.forEach(([x0, z0], side) => {
      const [x1, z1] = footprint[(side + 1) % footprint.length],
        long = Math.hypot(x1 - x0, z1 - z0);
      if (sides[side] !== 'street' || long < LEAST_WALL) return;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
        known = kinds.filter(({ by }) => !by || (by === 'shop') === !!trades?.[side]?.length);
      for (let at = every * (0.2 + 0.6 * random()); at < long - 0.7; at += every * (0.55 + 0.9 * random())) {
        const fitting = known.filter(({ kind }) => kind !== last);
        let left = random() * fitting.reduce((sum, { often }) => sum + often, 0);
        const chosen = fitting.find(({ often }) => (left -= often) <= 0) ?? fitting[0],
          { often: _often, by: _by, out, room = 0, count, ...row } = chosen,
          // the houses lie to the left of their sides, the street to the right
          [x, z] = [x0 + ux * at - uz * out, z0 + uz * at + ux * out],
          free = Array.from({ length: Math.ceil(passage) + 1 }, (_, i) => out + 0.4 + (i * (passage - 0.4)) / Math.ceil(passage)).every(
            away => isFree(x0 + ux * at - uz * away, z0 + uz * at + ux * away),
          );
        if (!free || at < room + 0.5 || at > long - room - 0.5 || !isClear(x, z, apart + room)) continue;
        last = chosen.kind;
        const number = count && { count: count[0] + Math.floor(random() * (count[1] - count[0] + 1)) };
        rows.push({ ...row, ...number, x, z, yaw: Math.atan2(-uz, ux) });
        take({ x, z });
      }
    });
  return rows;
}
