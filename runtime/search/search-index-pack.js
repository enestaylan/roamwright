/**
 * The index of a world's search, packed small for the way to the visitor: gathered while the world's page is built, sent as plain numbers
 * and words, and unpacked when the search first opens. What is said often (a space, the name of a place, a sort) stands once in a table, a
 * spot by its distance from its space's middle.
 *
 * ```js
 * const mill = { name: 'The Mill', kind: 'building', spots: [{ space: 'vale', place: 'Millbrook', x: 112, z: 40, target: 'place' }] };
 * const packed = packSearchIndex([mill], { originOf: () => [100, 0] }); // as the page is built; it can be written as JSON
 * const entries = unpackSearchIndex(packed); // on the page: what createWorldSearch takes
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a large search index, small on its way to the visitor
 * @module
 */

// The bits of an entry's flags.
const SCENE_ONLY = 1,
  LARGE = 2,
  FLY = 4;
// What only some spots have, in one number: the target in 4 bits, the book in 3, the chapter in 5, and whether a reference follows.
const HAS_REF = 1 << 12;

// A list in which a value stands once, and the index of each.
function createTable(...first) {
  const values = [...first],
    indices = new Map(first.map((value, i) => [value, i]));
  return {
    values,
    has: value => indices.has(value),
    indexOf(value) {
      if (!indices.has(value)) indices.set(value, values.push(value) - 1);
      return indices.get(value);
    },
  };
}

/**
 * Packs the entries of a search, by name. An entry without a spot is left out.
 *
 * @param {Iterable<{ name: string, kind: string, spots: object[], aliases?: Iterable<string>, sceneOnly?: boolean, large?: boolean, fly?: boolean }>}
 *   entries `sceneOnly`: found in a scene alone; `large`: seen from farther off; `fly`: met in the air. A spot has `space`, `place`, `x`, `z`
 *   in whole metres and the `target` it leads to (at most 16 sorts), and may have `ref`, whom exactly, and `book` (to 7) and `chapter` (to 31).
 * @param {object} [options]
 * @param {(space: string) => ([x: number, z: number])} [options.originOf] The middle of a space, metres.
 * @returns {object} Tables of the spaces (`s`), their middles (`o`), places (`p`), kinds (`k`), targets (`t`) and references (`r`), the spots (`u`)
 *   and the entries (`e`): plain data.
 */
export function packSearchIndex(entries, { originOf = () => [0, 0] } = {}) {
  const spaces = createTable(),
    places = createTable(),
    kinds = createTable(),
    targets = createTable('place'),
    refs = createTable(),
    origins = [],
    numbers = [],
    known = new Map();

  function indexOfSpace(id) {
    if (!spaces.has(id)) origins.push(...originOf(id).map(Math.round));
    return spaces.indexOf(id);
  }
  function indexOfSpot({ space: id, place: name, x, z, target, ref: who, book = 0, chapter = 0 }) {
    const space = indexOfSpace(id),
      place = places.indexOf(name),
      from = [x - origins[space * 2], z - origins[space * 2 + 1]],
      sort = targets.indexOf(target),
      ref = who ? refs.indexOf(who) + 1 : 0,
      details = (sort & 15) | ((book & 7) << 4) | ((chapter & 31) << 7) | (ref ? HAS_REF : 0),
      row = [details ? ~space : space, place, ...from, ...(details ? [details] : []), ...(ref ? [ref] : [])],
      key = row.join('|');
    if (!known.has(key)) {
      known.set(key, known.size);
      numbers.push(...row);
    }
    return known.get(key);
  }

  const packed = [];
  for (const { name, kind, spots, aliases = [], sceneOnly, large, fly } of entries) {
    if (!spots.length) continue;
    const flags = (sceneOnly ? SCENE_ONLY : 0) | (large ? LARGE : 0) | (fly ? FLY : 0),
      others = [...aliases].filter(alias => alias && alias.toLowerCase() !== name.toLowerCase()).join('|'),
      row = [name, kinds.indexOf(kind), flags, [...new Set(spots.map(indexOfSpot))]];
    if (others) row.push(others);
    packed.push(row);
  }
  packed.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
  return { s: spaces.values, o: origins, p: places.values, k: kinds.values, t: targets.values, r: refs.values, u: numbers, e: packed };
}

// The spots one after another: space, place, x and z from the space's middle; and where the space is written as its complement (below 0),
// its details, and the reference if they say so.
function unpackSpots({ s: spaces, o: origins, p: places, t: targets, r: refs, u: numbers }) {
  const spots = [];
  for (let i = 0; i < numbers.length; ) {
    const first = numbers[i++],
      space = first < 0 ? ~first : first,
      place = numbers[i++],
      x = origins[space * 2] + numbers[i++],
      z = origins[space * 2 + 1] + numbers[i++],
      details = first < 0 ? numbers[i++] : 0,
      book = (details >>> 4) & 7,
      chapter = (details >>> 7) & 31,
      ref = details & HAS_REF ? refs[numbers[i++] - 1] : '';
    const spot = { space: spaces[space], place: places[place], x, z, target: targets[details & 15], ref };
    if (book || chapter) Object.assign(spot, { book, chapter });
    spots.push(spot);
  }
  return spots;
}

/**
 * Unpacks an index into the entries that `createWorldSearch` takes.
 *
 * @param {object} packed What `packSearchIndex` gave.
 * @returns {object[]} The entries, each with its spots in the world's metres.
 */
export function unpackSearchIndex(packed) {
  const spots = unpackSpots(packed);
  return packed.e.map(([name, kind, flags, spotIds, aliases], i) => ({
    id: `ws:${i}`,
    name,
    kind: packed.k[kind],
    sceneOnly: (flags & SCENE_ONLY) !== 0,
    large: (flags & LARGE) !== 0,
    fly: (flags & FLY) !== 0,
    aliases: aliases ? aliases.split('|') : [],
    spots: spotIds.map(id => spots[id]),
  }));
}
