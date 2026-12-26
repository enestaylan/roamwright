/**
 * Gathers the entries of a world's search from the world's own data: one entry for a name however often it is met, and one spot for whoever
 * stands together. For the build of a page, whose index `packSearchIndex` (`runtime/search/search-index-pack.js`) then packs.
 *
 * ```js
 * const { entry, addSpot, entries } = createSearchGatherer({ placeOf: () => 'Millbrook' });
 * addSpot(entry('mill', 'The Mill', 'building'), { space: 'vale', x: 12, z: 40 });
 * addSpot(entry('ann', 'Ann', 'person', { aliases: ['the miller'] }), { space: 'vale', x: 14, z: 41, target: 'person', ref: 'ann' });
 * entries(); // what packSearchIndex takes
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a search index gathered from the world's data, each name and each spot once
 * @module
 */

/**
 * One kind of apostrophe, whichever the data writes.
 * @param {string} text
 * @returns {string}
 */
export const plainQuotes = text => String(text ?? '').replace(/[\u2018\u2019\u2032`]/g, "'");

/**
 * A name as it is compared: "The Millstone Inn" and "millstone inn" are one.
 * @param {string} text
 * @returns {string}
 */
export const nameKey = text =>
  plainQuotes(text)
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * A place as a row of a list has room for it: without the words that say more than where it is, and where it is still long, only what stands
 * before its first comma.
 *
 * @param {string} text "The quay at Low Haven, some weeks earlier"
 * @param {{ without?: RegExp, most?: number, least?: number }} [options] `without`: what is left out; the letters a row holds (38), and how
 *   many must be left when it is cut (6).
 * @returns {string}
 */
export function shortPlace(text, { without = /(?!)/, most = 38, least = 6 } = {}) {
  const whole = plainQuotes(text).replace(without, '').trim(),
    head = whole.split(',')[0].trim();
  return whole.length > most && head.length >= least ? head : whole;
}

/**
 * The sort of a thing by the first rule that holds for it.
 *
 * @template T
 * @param {ReadonlyArray<[sort: string, holds: (thing: T) => unknown]>} rules In the order they are asked.
 * @param {T} thing
 * @param {string} other Where none holds.
 * @returns {string}
 */
export const firstRule = (rules, thing, other) => rules.find(([, holds]) => holds(thing))?.[0] ?? other;

/**
 * From a place's middle towards where one arrives at it, by `most` metres at the most: out of its walls, still before it.
 * @param {number} x
 * @param {number} z
 * @param {number} ax Where one arrives, and `az`.
 * @param {number} az
 * @param {number} [most=10] Metres.
 * @returns {[number, number]}
 */
export function stepTowards(x, z, ax, az, most = 10) {
  const dx = ax - x,
    dz = az - z,
    d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || d < 0.2) return [x, z];
  if (d <= most) return [ax, az];
  const share = most / d;
  return [x + dx * share, z + dz * share];
}

/**
 * The name of the place a spot is at: of those near enough, the one that comes first by its distance over its weight.
 * @param {Iterable<{ x: number, z: number, name: string, reach: number, weight?: number }>} places `reach`: metres from which it still
 *   names a spot. `weight`: a city counts from farther than a lane in it.
 * @param {number} x
 * @param {number} z
 * @returns {string} Empty where none is near.
 */
export function nearestName(places, x, z) {
  let best = '',
    least = Infinity;
  for (const { x: px, z: pz, name, reach, weight = 1 } of places) {
    const d = Math.hypot(px - x, pz - z);
    if (d > reach || d / weight >= least) continue;
    least = d / weight;
    best = name;
  }
  return best;
}

/**
 * @param {object} [options]
 * @param {(space: string) => boolean} [options.isOpen] Whether a visitor can come to a space: a spot in another is left out.
 * @param {(space: string, x: number, z: number) => string} [options.placeOf] The name of the place a spot is at, if the spot does not say.
 * @param {(place: string) => string} [options.tidy] That name as a row of the list has room for it.
 * @param {number} [options.apart=6] Metres: two spots of an entry nearer than this are one.
 * @returns {{ entry: Function, addSpot: Function, has: (key: string) => boolean, entries: () => object[] }}
 *   - `entry(key, name, kind, { aliases, large, fly })`: the entry of a key, made if it is not there yet; what is said of it again is added.
 *   - `addSpot(entry, { space, x, z, place, target, ref, book, chapter }, { standing, apart })`: a spot of it. `standing` (true): it is there
 *     whenever one comes, not only in a scene; an entry's `standing` counts them.
 *   - `entries()`: what `packSearchIndex` takes. Who stands in the world is looked for where they stand; the spots of scenes are only those of
 *     a name found nowhere else.
 */
export function createSearchGatherer({ isOpen = () => true, placeOf = () => '', tidy = place => place, apart = 6 } = {}) {
  const byKey = new Map();

  function entry(key, name, kind, { aliases = [], large = false, fly = false } = {}) {
    if (!byKey.has(key))
      byKey.set(key, { name: plainQuotes(name).trim(), kind, large: false, fly: false, aliases: new Set(), spots: [], standing: 0 });
    const known = byKey.get(key);
    known.large ||= large;
    known.fly ||= fly;
    for (const alias of aliases) {
      const clean = plainQuotes(alias).trim();
      if (clean && clean.toLowerCase() !== known.name.toLowerCase()) known.aliases.add(clean);
    }
    return known;
  }

  function addSpot(known, spot, { standing = true, apart: gap = apart } = {}) {
    if (!spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.z) || !isOpen(spot.space)) return;
    const { space, target = 'place', ref = '', book = 0, chapter = 0 } = spot,
      x = Math.round(spot.x),
      z = Math.round(spot.z),
      isSame = other =>
        other.space === space && other.book === book && other.chapter === chapter && Math.hypot(other.x - x, other.z - z) <= gap,
      there = known.spots.find(isSame);
    if (!there) known.spots.push({ space, place: tidy(spot.place || placeOf(space, x, z)), x, z, target, ref, book, chapter, standing });
    else if (standing && !there.standing) Object.assign(there, { target, ref, standing });
    else return;
    if (standing) known.standing++;
  }

  return {
    entry,
    addSpot,
    has: key => byKey.has(key),
    entries: () =>
      [...byKey.values()].map(({ standing, spots, ...told }) => ({
        ...told,
        sceneOnly: !standing,
        spots: standing ? spots.filter(spot => spot.standing) : spots,
      })),
  };
}
