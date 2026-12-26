/**
 * Houses where a map has streets and no plans: open map data often knows every lane of a place and half its houses.
 * {@link fillStreets} lays plots along the bare stretches by the rule villages are laid by (`standHousesAlong`), and gives them back as
 * footprints, so that they go to the same building makers as the measured ones.
 *
 * @level place
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { standHousesAlong } from '../towns/house-plots.js';

/** The kinds of street nobody builds along: the ways out of a place and the ways of feet. */
const BARE = new Set(['motorway', 'trunk', 'track', 'path', 'footway', 'bridleway', 'cycleway', 'steps', 'service']);

const CELL = 24; // metres to a cell of the index of what stands already

// Circles kept clear, by the cell their middles lie in, so that a town of thousands of houses is asked as fast as a hamlet.
function createCircles(circles) {
  const cells = new Map(),
    keyOf = (i, j) => i * 65536 + j;
  let widest = 0;
  const add = (x, z, r) => {
    const key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([x, z, r]);
    widest = Math.max(widest, r);
  };
  for (const circle of circles) add(...circle);
  function free(x, z, r) {
    const reach = r + widest;
    for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++)
      for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++)
        for (const one of cells.get(keyOf(i, j)) ?? []) if (Math.hypot(one[0] - x, one[1] - z) < r + one[2]) return false;
    return true;
  }
  return { add, free };
}

/**
 * Make up houses along a map's streets where it has none.
 * @param {object} options
 * @param {import('./map-features.js').MapData} options.data - The place, mended (`mendMapData`); it is not changed.
 * @param {import('./map-ground.js').MapGround} options.place - Its ground.
 * @param {{ x: number, z: number, r: number, houses: number }[]} options.quarters - Where: the middle and the radius of each built-up
 *   part in metres, and how many houses may be made up in it at the most. Outside them nothing is made up.
 * @param {number} [options.seed=0] - Other houses along the same streets.
 * @param {number} [options.scale=1.35] - The size of the houses: 1 is a village's cottages, 6 m by 5 m.
 * @param {(street: import('./map-streets.js').LaidStreet) => boolean} [options.lined] - Whether houses stand along a street: all but
 *   the ways out of a place and the ways of feet when omitted.
 * @returns {(import('./map-features.js').MapFootprint & { madeUp: true })[]} The footprints made up, each clear of the streets, of the water and of every
 *   house the data has.
 */
export function fillStreets({ data, place, quarters, seed = 0, scale = 1.35, lined = street => !BARE.has(street.kind) }) {
  const roads = place.streets.filter(lined).map(({ fine, w }) => ({ fine, w })),
    made = [],
    // each house of the data as circles along its walls, so that a long one is kept clear of over its length and no farther
    taken = data.footprints.flatMap(({ outline }) =>
      outline.flatMap(([x, z], i) => {
        const [nextX, nextZ] = outline[(i + 1) % outline.length],
          pieces = Math.max(1, Math.ceil(Math.hypot(nextX - x, nextZ - z) / 6));
        return Array.from({ length: pieces }, (_, k) => [x + ((nextX - x) * k) / pieces, z + ((nextZ - z) * k) / pieces, 2.5]);
      }),
    );
  quarters.forEach((quarter, order) => {
    const near = taken.filter(([x, z]) => Math.hypot(x - quarter.x, z - quarter.z) < quarter.r + 40),
      standing = createCircles([...near, ...made.map(house => [house.x, house.z, house.r])]);
    standHousesAlong({
      centre: quarter,
      roads,
      random: mulberry32(seed * 31 + order * 977 + 5),
      ground: place.heightAt,
      roadDistance: (x, z) => place.streetDistance(x, z) + 3, // this one gives metres to the edge; the rule counts from the middle
      riverDistance: place.riverDistance,
      waterLevel: place.coast ? 0 : -Infinity,
      clear: (x, z) => (place.shoreAt(x, z) > 12 && place.lakeDistance(x, z) > 8 ? Infinity : 0),
      scale,
      free: standing.free,
      build({ x, z, w, d, rot, r }) {
        made.push({ x, z, r, outline: rectangleCorners(x, z, w, d, rot) });
        standing.add(x, z, r);
      },
    });
  });
  // the rule asks at a house's middle; at a corner of two streets one of its own corners may still stand in the other
  return made
    .filter(({ outline }) => outline.every(([x, z]) => place.streetDistance(x, z) > 0.4))
    .map(({ outline }) => ({ outline, madeUp: true }));
}
