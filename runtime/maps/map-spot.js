/**
 * Pure map coordinate containment, atlas-to-land lookup, and nearest-place spot descriptions.
 *
 * ```js
 * const haven = { id: 'haven', name: 'The Haven', x0: -200, z0: -200, size: 400 },
 *   spot = describeMapSpot({ land: haven, x: 60, z: 0, namedPlaces: [{ name: 'Low Haven', x: 0, z: 0 }] });
 * console.log(isOnLand(haven, 60, 0), spot.where); // true, and which way from Low Haven it lies
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need what a bare spot of a map is, told by the place it lies near
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Eight cardinal and intercardinal compass directions clockwise from north (`-z`).
 * @type {ReadonlyArray<string>}
 */
export const COMPASS_WINDS = Object.freeze(['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']);

/**
 * Tests whether `(x, z)` lies within a square land's bounds `[x0, x0 + size] x [z0, z0 + size]`.
 *
 * @param {{ x0: number, z0: number, size: number }} land
 * @param {number} x World X coordinate in metres.
 * @param {number} z World Z coordinate in metres.
 * @returns {boolean}
 */
export function isOnLand(land, x, z) {
  return x >= land.x0 && x <= land.x0 + land.size && z >= land.z0 && z <= land.z0 + land.size;
}

/**
 * Maximum axis distance from the centre of a square land, normalised by its side length (0 at centre, 0.5 at edge).
 *
 * @param {{ x0: number, z0: number, size: number }} land
 * @param {number} x World X coordinate in metres.
 * @param {number} z World Z coordinate in metres.
 * @returns {number}
 */
export function landOffCentre(land, x, z) {
  return Math.max(Math.abs(x - land.x0 - land.size / 2), Math.abs(z - land.z0 - land.size / 2)) / land.size;
}

/**
 * Finds the flyable land covering atlas point `(x, y)`. Where overlapping lands both contain the point,
 * chooses the land in which the point lies deeper inside its square.
 *
 * @template {{ x0: number, z0: number, size: number, fromAtlas: (x: number, y: number) => [number, number] }} T
 * @param {Iterable<T>} lands Candidate lands.
 * @param {number} x Atlas X coordinate.
 * @param {number} y Atlas Y coordinate.
 * @returns {T | null}
 */
export function findLandAtAtlas(lands, x, y) {
  let best = null;
  let least = Infinity;
  for (const land of lands) {
    if (typeof land.fromAtlas !== 'function') continue;
    const [lx, lz] = land.fromAtlas(x, y);
    const off = landOffCentre(land, lx, lz);
    if (isOnLand(land, lx, lz) && off < least) {
      least = off;
      best = land;
    }
  }
  return best;
}

/**
 * Describes an arbitrary spot `(x, z)` on a land relative to its nearest named place,
 * with a look target `(lx, lz)` facing that landmark.
 *
 * @param {object} options
 * @param {{ id: string, name: string, size: number }} options.land Target land.
 * @param {number} options.x World X coordinate in metres.
 * @param {number} options.z World Z coordinate in metres.
 * @param {ReadonlyArray<{ name: string, x: number, z: number }>} options.namedPlaces Named reference places on the land.
 * @param {number} [options.nearShare=0.03] Fraction of `land.size` within which a spot reads as "near" the place.
 * @param {ReadonlyArray<string>} [options.winds=COMPASS_WINDS] Eight compass direction names clockwise from north.
 * @returns {{ land: string, x: number, z: number, lx: number, lz: number, where: string }}
 */
export function describeMapSpot({ land, x, z, namedPlaces, nearShare = 0.03, winds = COMPASS_WINDS }) {
  let nearest = null;
  let least = Infinity;
  for (let i = 0; i < namedPlaces.length; i++) {
    const namedPlace = namedPlaces[i];
    const d = Math.hypot(namedPlace.x - x, namedPlace.z - z);
    if (d < least) {
      least = d;
      nearest = namedPlace;
    }
  }
  if (!nearest) return { land: land.id, x, z, lx: x, lz: z - 1, where: 'in ' + land.name };
  const wind = winds[(Math.round(Math.atan2(x - nearest.x, nearest.z - z) / (TAU / 8)) + 8) % 8];
  const near = least < land.size * nearShare;
  return {
    land: land.id,
    x,
    z,
    lx: nearest.x,
    lz: near ? nearest.z - 1 : nearest.z,
    where: (near ? 'near ' : wind + ' of ') + nearest.name,
  };
}

/**
 * Formats a map selection card for a visitor-chosen spot.
 *
 * @param {object} options
 * @param {{ id: string, name: string, size: number }} options.land
 * @param {number} options.x World X coordinate in metres.
 * @param {number} options.z World Z coordinate in metres.
 * @param {object} options.at Sheet coordinates merged into the card (e.g. `{ x, z, land }` or `{ x, z, world: true }`).
 * @param {ReadonlyArray<{ name: string, x: number, z: number }>} options.namedPlaces
 * @param {string} [options.kindSuffix='a spot of your choosing']
 * @param {number} [options.nearShare=0.03]
 * @returns {object}
 */
export function formatSpotCard({ land, x, z, at, namedPlaces, kindSuffix = 'a spot of your choosing', nearShare = 0.03 }) {
  const spot = describeMapSpot({ land, x, z, namedPlaces, nearShare });
  return {
    ...at,
    name: spot.where[0].toUpperCase() + spot.where.slice(1),
    kind: `${land.name} · ${kindSuffix}`,
    spot,
  };
}
