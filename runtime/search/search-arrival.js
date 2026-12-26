/**
 * What a visitor needs at the end of a search, when the one they looked for may have moved, stands among others, sits on a roof or flies:
 * which of several is nearest, from how far each sort of thing is seen well, who stands in the way, and where one meets a flyer. The spot
 * itself is found by `findStandSpot`.
 *
 * ```js
 * const people = [{ x: 4, z: 9 }, { x: 5, z: 11 }];
 * const { minDist, maxDist, targetHeight } = standRange('ship'); // from 7 to 14 metres off, looking 3.2 metres up it
 * const others = othersAbout(people, people[0], 12);
 * findStandSpot({ target: people[0], ground: () => 0, minDist, maxDist, targetHeight, sightBlocked: others.between });
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need meeting the one who was looked for: from how far, past whom, on a roof or in the air
 * @module
 */

/**
 * From how near and how far each sort of thing is looked at, and how high its middle is, in metres: over open land (`open`), in a place
 * apart with less room (`apart`), and in a chamber (`room`). `other` is for all that has no line of its own; `large` for what is marked so,
 * or `large animal` for one sort.
 * @type {Record<'open' | 'apart' | 'room', Record<string, [near: number, far: number, middle: number]>>}
 */
export const STAND_RANGES = {
  open: {
    land: [12, 24, 4.5],
    city: [12, 24, 4.5],
    district: [8, 16, 2.4],
    soldiers: [8, 16, 2.4],
    building: [7, 14, 3.2],
    ship: [7, 14, 3.2],
    thing: [7, 14, 3.2],
    herd: [4.5, 7.5, 1.5],
    'large animal': [5.5, 9.5, 1.6],
    'large creature': [5.5, 9.5, 1.6],
    other: [4, 8, 1.5],
  },
  apart: { ship: [6, 14, 2.4], herd: [4.5, 7.5, 1.5], large: [5, 11, 2.2], other: [4, 7.5, 1.5] },
  room: { herd: [4.5, 7.5, 1.5], other: [2.2, 4.8, 1.4] },
};

/**
 * From how far something is looked at.
 *
 * @param {string} kind Its sort, a line of the table.
 * @param {object} [options]
 * @param {boolean} [options.large=false] Whether it is large for its sort.
 * @param {Record<string, number[]>} [options.ranges=STAND_RANGES.open] The table.
 * @returns {{ minDist: number, maxDist: number, targetHeight: number }} For `findStandSpot`.
 */
export function standRange(kind, { large = false, ranges = STAND_RANGES.open } = {}) {
  const [minDist, maxDist, targetHeight] = ranges[kind] ?? (large ? (ranges[`large ${kind}`] ?? ranges.large) : null) ?? ranges.other;
  return { minDist, maxDist, targetHeight };
}

/**
 * The nearest of many to a spot.
 *
 * @template T
 * @param {Iterable<T>} list
 * @param {{ x: number, z: number }} spot
 * @param {(each: T) => ({ x: number, z: number } | null)} [placeOf] Where one is; the thing itself has `x` and `z` unless given. Null leaves
 *   it out.
 * @param {number} [within=Infinity] Metres beyond which none counts.
 * @returns {T | null}
 */
export function nearestTo(list, spot, placeOf = each => each, within = Infinity) {
  let nearest = null,
    least = within;
  for (const each of list) {
    const at = placeOf(each),
      away = at ? Math.hypot(at.x - spot.x, at.z - spot.z) : Infinity;
    if (away >= least) continue;
    least = away;
    nearest = each;
  }
  return nearest;
}

/**
 * Tells where others stand about someone sought, so that the visitor is set down neither against them nor behind their backs.
 *
 * @param {Iterable<{ x: number, z: number }>} people Everybody there.
 * @param {{ x: number, z: number }} sought Where the one sought stands: whoever stands on that very spot is they.
 * @param {number} within Metres round them in which others count.
 * @param {{ reach?: number, breadth?: number }} [options] Metres kept from another (1.6), and how near a line of sight one hides it (0.5).
 * @returns {{ against: (x: number, z: number) => boolean, between: (from: object, to: object) => boolean }} Whether a place is within
 *   reach of another, and whether another stands in the line from one point to the other.
 */
export function othersAbout(people, sought, within, { reach = 1.6, breadth = 0.5 } = {}) {
  const others = [...people].filter(({ x, z }) => {
    const away = Math.hypot(x - sought.x, z - sought.z);
    return away < within && away > 0.3;
  });
  return {
    against: (x, z) => others.some(other => Math.hypot(other.x - x, other.z - z) < reach),
    between(from, to) {
      const [dx, dz] = [to.x - from.x, to.z - from.z],
        whole = dx * dx + dz * dz;
      return others.some(({ x, z }) => {
        const share = ((x - from.x) * dx + (z - from.z) * dz) / whole;
        return share > 0 && share < 1 && Math.hypot(from.x + dx * share - x, from.z + dz * share - z) < breadth;
      });
    },
  };
}

/**
 * Where a visitor in the air meets one who flies: ahead of them and a little to their side, so that they come on and pass.
 *
 * @param {{ x: number, y: number, z: number }} flyer
 * @param {number} heading The way they fly, radians: 0 goes towards +z.
 * @param {{ ahead: number, beside: number }} room Metres before them, and beside their way.
 * @returns {{ x: number, y: number, z: number, yaw: number, pitch: number, fly: true }} For `createVisitorStand`'s `stand`.
 */
export function beforeFlyer(flyer, heading, { ahead, beside }) {
  const [ax, az] = [Math.sin(heading), Math.cos(heading)],
    x = flyer.x + ax * ahead - az * beside,
    z = flyer.z + az * ahead + ax * beside;
  return { x, y: flyer.y, z, yaw: Math.atan2(x - flyer.x, z - flyer.z), pitch: 0, fly: true };
}

/**
 * Where a visitor in the air meets one who stands on a roof or a tower's top: at their own height, from the first side that is open.
 *
 * @param {{ x: number, y: number, z: number }} stander Their feet.
 * @param {(x: number, y: number, z: number) => boolean} isOpen Whether a flyer has room at a point.
 * @param {{ away?: number, above?: number, sides?: number }} [options] Metres off (6) and over their feet (2.2), and how many sides are
 *   tried (24).
 * @returns {{ x: number, y: number, z: number, yaw: number, pitch: number, fly: true } | null} Null where a wall stands on every side.
 */
export function besideAloft({ x, y, z }, isOpen, { away = 6, above = 2.2, sides = 24 } = {}) {
  for (let i = 0; i < sides; i++) {
    const angle = (i * 2 * Math.PI) / sides,
      at = metres => [x + Math.sin(angle) * metres, y + above, z + Math.cos(angle) * metres];
    if (![1, 2.5, 4, away].every(metres => isOpen(...at(metres)))) continue;
    const [atX, , atZ] = at(away);
    return { x: atX, y: y + above, z: atZ, yaw: angle, pitch: -Math.atan2(above - 1, away), fly: true };
  }
  return null;
}

/**
 * A spot told from a room's own middle, in the metres of the world it lies in: one that would lie far beyond the room's walls is taken for
 * such a one, and any other for one told in the world's metres already.
 *
 * @param {{ x: number, z: number }} spot
 * @param {{ origin?: { x: number, z: number }, cx?: number, cz?: number, bound?: number, bx?: number, bz?: number }} room Where its own metres
 *   begin, its middle if that is elsewhere, and how far it reaches.
 * @param {number} [spare=50] Metres beyond its reach that still count as within.
 * @returns {{ x: number, z: number }}
 */
export function fromRoomsMiddle({ x, z }, { origin, cx = origin?.x, cz = origin?.z, bx, bz, bound }, spare = 50) {
  const reach = Math.max(bound ?? bx ?? 1e6, bound ?? bz ?? 1e6) + spare;
  return origin && Math.hypot(x - cx, z - cz) > reach ? { x: x + origin.x, z: z + origin.z } : { x, z };
}

/**
 * Brings a spot within the edge of a land, where a visitor can stand before it.
 *
 * @param {{ x: number, z: number }} spot
 * @param {{ cx?: number, cz?: number, bound?: number, bx?: number, bz?: number }} land Its middle, and how far it reaches each way.
 * @param {number} [margin=20] Metres kept from the edge.
 * @returns {{ x: number, z: number }}
 */
export function withinEdge({ x, z }, { cx = 0, cz = 0, bound = Infinity, bx = bound, bz = bound }, margin = 20) {
  const kept = (at, middle, reach) => Math.max(middle - reach, Math.min(middle + reach, at));
  return { x: kept(x, cx, bx - margin), z: kept(z, cz, bz - margin) };
}
