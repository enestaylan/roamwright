/**
 * The places a world names, read from what its author wrote: its `places`, its named roads, the streets it writes names along, and what its
 * search finds besides. The map, the search and the addresses are made of the same rows. Worker-safe.
 *
 * ```js
 * const road = { name: 'Mill lane', line: [[-50, 0], [50, 0]] };
 * knownPlaces({ places: [{ name: 'The old mill', x: 40, z: -12 }], roads: [road] }).map(({ name, x }) => [name, x]); // [['The old mill', 40], ['Mill lane', 0]]
 * ```
 *
 * @level world
 * @need one list of all that a world names, for its map, its search and its addresses
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/**
 * The places of the map and the search.
 *
 * @param {object} options
 * @param {object[]} [options.places=[]] Rows of {@link rendering/maps/place-kinds!PLACE_FIELDS | PLACE_FIELDS}.
 * @param {{ line: number[][], name?: string }[]} [options.roads=[]] One that is named after a place is that place's.
 * @param {string} [options.road='Road'] What a road is said to be.
 * @returns {object[]}
 */
export const knownPlaces = ({ places = [], roads = [], road: what = 'Road' }) => [
  ...places.map(place => ({ kind: 'landmark', ...place })),
  ...roads
    .filter(road => road.name && !places.some(place => place.name === road.name))
    .map(({ name, line }) => ({ name, kind: 'district', what, line, ...middleOf(line) })),
];

/**
 * All that have an address of their own.
 *
 * @param {object} given The options of `createWorld`: `places`, `roads`, `names` and `search` are read.
 * @returns {object[]} For `createPlaceAddresses`.
 */
export function addressedPlaces({ places = [], roads = [], names, search }) {
  const known = knownPlaces({ places, roads }).map(row => (row.line ? { ...row, isPiece: true } : row)),
    streets = (Array.isArray(names?.streets) ? names.streets : [])
      .filter(({ name }) => name)
      .map(({ name, called, line }) => ({ ...{ name, called, line, kind: 'district', isPiece: true }, ...middleOf(line) })),
    found = (Array.isArray(search?.entries) ? search.entries : [])
      .filter(({ x, z }) => Number.isFinite(x) && Number.isFinite(z))
      .map(({ kind: what, ...entry }) => ({ ...entry, what, isPiece: true }));
  return [...known, ...streets, ...found];
}

/**
 * The range a camera needs from each named lookout, measured once when the land is ready.
 * @param {object[]} places The world's places with their optional `sight` in world metres.
 * @param {object[]} views Its named views.
 * @param {(x: number, z: number) => number} ground Height in metres.
 * @returns {{ x: number, y: number, z: number, distance: number }[]}
 */
export function sightRanges(places, views, ground) {
  const ranges = [];
  for (const { name, sight } of places) {
    if (!sight) continue;
    const view = views.find(row => row.place === name);
    if (!view) continue;
    const [x, up, z] = view.eye,
      y = (view.level ?? ground(x, z)) + up;
    ranges.push({ x, y, z, distance: Math.hypot(sight[0] - x, sight[1] - y, sight[2] - z) });
  }
  return ranges;
}

// The middle of a road, along its length.
function middleOf(line) {
  const steps = line.slice(1).map(([x, z], i) => Math.hypot(x - line[i][0], z - line[i][1]));
  let left = steps.reduce((sum, step) => sum + step, 0) / 2,
    i = 0;
  while (i < steps.length - 1 && left > steps[i]) left -= steps[i++];
  const share = steps[i] ? left / steps[i] : 0;
  return { x: lerp(line[i][0], line[i + 1][0], share), z: lerp(line[i][1], line[i + 1][1], share) };
}
