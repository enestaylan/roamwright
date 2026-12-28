/**
 * Pure geographic whereabouts calculation: compass bearings, human-readable distance rounding,
 * place-of-note resolution within cities, districts, landmarks, and regions, and directional
 * descriptions ("340 m north-east of …"). Zero per-frame allocations. Worker-safe.
 *
 * ```js
 * console.log(bearingOf(10, 0), distanceText(roundedDistance(343)), inSentence('The Old Mill')); // 90 '340 m' 'the Old Mill'
 * ```
 *
 * @level page
 * @need where the visitor is, in words
 * @module
 */

/**
 * Eight compass point names clockwise from north (`-z`).
 * @type {ReadonlyArray<string>}
 */
export const COMPASS_CARDINALS = Object.freeze(['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']);

/**
 * Default whereabouts parameters by location kind: reach radius (metres), priority weight,
 * whether distances may be reported from this kind, and compass-strip marking range (metres).
 * @type {Readonly<Record<string, { reach: number, weight: number, from: boolean, marked: number }>>}
 */
export const DEFAULT_PLACE_KINDS = Object.freeze({
  city: { reach: 420, weight: 3, from: true, marked: 8000 },
  district: { reach: 250, weight: 1, from: false, marked: 0 },
  landmark: { reach: 130, weight: 1, from: true, marked: 1500 },
});

/**
 * Compass bearing in degrees `[0, 360)` from north (`-z`) clockwise through east (`+x`).
 *
 * @param {number} dx East-west delta in metres.
 * @param {number} dz North-south delta in metres (`-z` is north).
 * @returns {number} Bearing in degrees `[0, 360)`.
 */
export function bearingOf(dx, dz) {
  const b = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return b < 0 ? b + 360 : b;
}

/**
 * Rounds a distance in metres to clean display steps (tens of metres under 1 km,
 * tenths of a kilometre under 10 km, whole kilometres beyond).
 *
 * @param {number} d Distance in metres.
 * @returns {number} Rounded distance in metres.
 */
export function roundedDistance(d) {
  return d < 995 ? Math.round(d / 10) * 10 : d < 9950 ? Math.round(d / 100) * 100 : Math.round(d / 1000) * 1000;
}

/**
 * Formats a rounded distance in metres as text (`'340 m'`, `'1.4 km'`, `'12 km'`).
 *
 * @param {number} m Rounded distance in metres.
 * @returns {string}
 */
export function distanceText(m) {
  return m < 1000 ? `${m} m` : m < 10000 ? `${(m / 1000).toFixed(1)} km` : `${m / 1000} km`;
}

/**
 * Adjusts a place name for mid-sentence use by lowercasing a leading `'The '`.
 *
 * @param {string} name
 * @returns {string}
 */
export function inSentence(name) {
  return name.startsWith('The ') ? 'the' + name.slice(3) : name;
}

/**
 * Creates a zero-allocation whereabouts tracker for a world of lands and spaces.
 *
 * @param {object} options
 * @param {() => ReadonlyArray<object>} options.getLocations Returns all world locations.
 * @param {() => { id: string, flyable?: boolean, name?: string, origin?: { x: number, z: number } }} options.getSpace Returns the active space.
 * @param {Record<string, { reach: number, weight: number, from: boolean, marked: number }>} [options.kinds=DEFAULT_PLACE_KINDS]
 * @param {(x: number, z: number, space: object) => string | null} [options.customPlaceName] Optional override returning a custom place name for a land (return null to use default location lookup).
 * @param {(loc: object) => boolean} [options.isExcludedAnchor] Return true to skip a location as a "distance from" anchor.
 * @param {(loc: object) => boolean} [options.isLocationShown] Return true when a location currently exists in the world.
 * @param {number} [options.regionReach=1800] Maximum metres from a region centre within which it is named; a region location's
 *   own `reach` (metres) stands for it, for a region smaller than the land's others.
 * @param {string} [options.defaultSpaceId='world'] Space id assumed when `loc.space` is omitted.
 * @param {ReadonlyArray<string>} [options.points=COMPASS_CARDINALS] Eight compass direction names clockwise from north.
 * @returns {{ kindOf: (loc: object) => object | null, placeAt: { x: number, z: number }, placeOf: (loc: object) => boolean,
 *   landPlaceName: (x: number, z: number) => string, placeName: (x: number, z: number) => string,
 *   where: { name: string, way: string, loc: object | null, m: number, point: number },
 *   update: (x: number, z: number) => boolean }}
 */
export function createWhereabouts({
  getLocations,
  getSpace,
  kinds = DEFAULT_PLACE_KINDS,
  customPlaceName,
  isExcludedAnchor = () => false,
  isLocationShown = () => true,
  regionReach = 1800,
  defaultSpaceId = 'world',
  points = COMPASS_CARDINALS,
}) {
  const kindOf = loc => kinds[loc.kind] ?? null;
  const placeAt = { x: 0, z: 0 };
  const anchor = { loc: null, d: 0, b: 0, at: false };
  const where = { name: '', way: '', loc: null, m: 0, point: 0 };

  function placeOf(loc) {
    if (!isLocationShown(loc)) return false;
    const space = getSpace();
    if ((loc.space ?? defaultSpaceId) !== space.id) return false;
    if (loc.x !== undefined) {
      placeAt.x = loc.x;
      placeAt.z = loc.z;
      return true;
    }
    if (!loc.off || !space.origin) return false;
    placeAt.x = space.origin.x + loc.off[0];
    placeAt.z = space.origin.z + loc.off[1];
    return true;
  }

  function landPlaceName(x, z) {
    const locations = getLocations();
    const space = getSpace();
    let city = null;
    let cityD = 1;
    let place = null;
    let placeD = 1;
    let region = null;
    let regionD = Infinity;
    let land = '';
    for (let i = 0; i < locations.length; i++) {
      const loc = locations[i];
      if (!placeOf(loc)) continue;
      const distance = Math.sqrt((placeAt.x - x) ** 2 + (placeAt.z - z) ** 2);
      if (loc.kind === 'region') {
        if (loc.id === space.id) land = loc.name;
        else if (distance < (loc.reach ?? regionReach) && distance < regionD) {
          regionD = distance;
          region = loc;
        }
        continue;
      }
      const K = kindOf(loc);
      if (!K || !K.reach) continue;
      const share = distance / K.reach;
      if (loc.kind === 'city') {
        if (share < cityD) {
          cityD = share;
          city = loc;
        }
      } else if (share < placeD) {
        placeD = share;
        place = loc;
      }
    }
    if (city) return place ? `${city.name} · ${place.name}` : city.name;
    return place?.name ?? region?.name ?? land;
  }

  function placeName(x, z) {
    const space = getSpace();
    if (customPlaceName) {
      const custom = customPlaceName(x, z, space);
      if (custom !== null && custom !== undefined) return custom;
    }
    if (!space.flyable) return space.name ?? '';
    return landPlaceName(x, z) || (space.name ?? '');
  }

  function findAnchor(x, z, name) {
    const locations = getLocations();
    anchor.loc = null;
    anchor.at = false;
    let best = Infinity;
    for (let i = 0; i < locations.length; i++) {
      const loc = locations[i];
      const kind = kindOf(loc);
      if (!kind || !kind.from || !placeOf(loc) || isExcludedAnchor(loc)) continue;
      const dx = x - placeAt.x;
      const dz = z - placeAt.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      if (distance < kind.reach && (loc.kind !== 'city' || name.includes(loc.name))) anchor.at = true;
      if (distance / kind.weight < best) {
        best = distance / kind.weight;
        anchor.loc = loc;
        anchor.d = distance;
        anchor.b = bearingOf(dx, dz);
      }
    }
  }

  function update(x, z) {
    const space = getSpace();
    const name = placeName(x, z);
    let loc = null;
    let metres = 0;
    let point = 0;
    if (space.flyable && name) {
      findAnchor(x, z, name);
      if (!anchor.at && anchor.loc) {
        loc = anchor.loc;
        metres = roundedDistance(anchor.d);
        point = Math.round(anchor.b / 45) % 8;
      }
    }
    if (name === where.name && loc === where.loc && metres === where.m && point === where.point) return false;
    where.name = name;
    where.loc = loc;
    where.m = metres;
    where.point = point;
    where.way = loc ? `${distanceText(metres)} ${points[point]} of ${inSentence(loc.name)}` : '';
    return true;
  }

  return { kindOf, placeAt, placeOf, landPlaceName, placeName, where, update };
}

/** The metres round a place within which it is the one that is named, by its kind, for {@link nearestNamed}; `other` is any kind not told here. */
export const NAMED_REACH = Object.freeze({ city: 420, region: 900, other: 130 });

/**
 * The place whose name is given where the visitor is: the nearest named place within its reach, or, only where there is none, the region whose
 * middle is nearest, within twice its reach. Near and far are told by each place's own reach, so that a city is not named after the hills beyond it.
 *
 * ```js
 * nearestNamed([{ name: 'The Mill', kind: 'landmark', x: 40, z: 0 }], 0, 0)?.name; // 'The Mill'
 * ```
 *
 * @template {{ kind: string, x: number, z: number, reach?: number }} Place
 * @param {Iterable<Place>} places Each with where it stands and, if it has one of its own, its `reach`, metres.
 * @param {number} x Where the visitor is, metres.
 * @param {number} z
 * @param {Record<string, number>} [reaches] {@link NAMED_REACH}.
 * @returns {Place | null}
 */
export function nearestNamed(places, x, z, reaches = NAMED_REACH) {
  let best = null,
    least = Infinity;
  for (const place of places) {
    const isRegion = place.kind === 'region',
      away = Math.hypot(place.x - x, place.z - z) / (place.reach ?? reaches[place.kind] ?? reaches.other),
      rank = isRegion ? away + 1 : away; // a region comes after every place
    if (rank < (isRegion ? 2 : 1) && rank < least) [best, least] = [place, rank];
  }
  return best;
}
