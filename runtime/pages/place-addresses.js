/**
 * The address of every place of a world, made from its name: `location/the-old-mill`. The rows are read as the world names them, so that a
 * place has its address by its name alone. Two that would share one are refused when the world starts.
 *
 * ```js
 * const places = createPlaceAddresses([
 *   { name: 'The old mill', x: 40, z: -12, reach: 8 },
 *   { name: 'Çarşı Kapısı', called: 'The market gate', x: -30, z: 6 },
 * ]);
 * places.pathOf(places.rows[1]); // 'location/the-market-gate'
 * places.find('location/the-old-mill').name; // 'The old mill'
 * places.at(44, -10).name; // 'The old mill': the visitor is within its reach
 * ```
 *
 * @level world
 * @need an address made from the name of each place, and the place a visitor is at
 * @module
 */
import { nearestOnLine } from '../../math/plane/along-line.js';
import { decodeRouteSegment } from './url-router.js';

/** What stands between a world's own address and the name of one of its places: `/valley/location/the-old-mill/`. */
export const PLACE_FOLDER = 'location';

// Letters that no accent can be taken off.
const PLAIN = { ı: 'i', ø: 'o', œ: 'oe', æ: 'ae', ß: 'ss', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ħ: 'h' },
  WITHIN = 35, // metres past its reach within which a visitor is at a place
  BESIDE = 12, // metres that a street counts as farther off: what stands at it has the word
  KEEPS = 6; // metres nearer that another must be before it takes the place of the one a visitor is at

/**
 * A name in plain lower-case letters, digits and hyphens.
 *
 * @param {string} name
 * @returns {string} Empty for a name without any letter of the Latin alphabet and any digit.
 */
export const addressSlug = name =>
  String(name)
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^\x00-\x7f]/g, letter => PLAIN[letter] ?? ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * What a place is called in the language of the page, with its own name beside it where that is another.
 *
 * @param {{ name: string, called?: string }} place
 * @returns {string} `The market gate (Çarşı Kapısı)`.
 */
export const wholeName = ({ name, called }) => (called && called !== name ? `${called} (${name})` : name);

/**
 * Gives each place its address.
 *
 * @param {ReadonlyArray<{ name: string, called?: string, x: number, z: number, reach?: number, line?: number[][], isPiece?: boolean }>} rows The places. `called` is what
 *   the page calls a place whose name is in another language: the address is made from it. `reach` is how far about its middle the place itself goes, metres; a street
 *   has its `line` of `[x, z]` instead.
 *   A row with `isPiece` is one of several that make a thing of one name, as the pieces of a street do, in whatever spelling: they share an address, which leads to the first.
 * @param {object} [options]
 * @param {string} [options.call='createPlaceAddresses'] Whom an error names.
 * @returns {{ rows: object[], slugOf: (place: object) => string | null, pathOf: (place: object) => string, find: (path: string) => object | null,
 *   isPlace: (path: string) => boolean, rowOf: (to: { name: string, x: number, z: number }) => object | null,
 *   at: (x: number, z: number, options?: { last?: object | null, within?: number, keeps?: number, only?: (place: object) => boolean }) => object | null }} `rows`: those that have an address of
 *   their own; `find`: the place an address names, null if none does; `isPlace`: whether an address is of the places' folder at all; `rowOf`: the
 *   place that something found by a search or on a map is; `at`: the place a point is at: the smallest that reaches over it, else the nearest within
 *   `within` metres (35) of what it reaches, and still `last` until another is nearer by `keeps` metres (6); `only` says which of them count there, unless all do.
 * @throws {TypeError} In one line, for two places of one address and for a name that gives none.
 */
export function createPlaceAddresses(rows, { call = 'createPlaceAddresses' } = {}) {
  const bySlug = new Map(),
    slugs = new Map(),
    own = [];
  for (const row of rows) {
    const slug = addressSlug(row.called ?? row.name),
      other = bySlug.get(slug);
    if (!slug)
      throw new TypeError(`${call}: "${row.name}" gives no address, which is made of the letters a to z: say what it is \`called\` there`);
    slugs.set(row, slug);
    if (other && row.isPiece && (other.name === row.name || (row.line && other.line))) continue; // a street in two spellings is one
    if (other)
      throw new TypeError(
        `${call}: "${other.name}" and "${row.name}" would both be at ${PLACE_FOLDER}/${slug}: give one another name, or say what it is \`called\``,
      );
    bySlug.set(slug, row);
    own.push(row);
  }
  const slugOf = place => slugs.get(place) ?? null,
    pathOf = place => `${PLACE_FOLDER}/${slugOf(place)}`;

  function find(path) {
    const [folder, raw = '', more] = path.split('/').filter(Boolean);
    if (folder !== PLACE_FOLDER || more !== undefined) return null;
    const slug = addressSlug(decodeRouteSegment(raw));
    return bySlug.get(slug) ?? bySlug.get(`the-${slug}`) ?? null;
  }
  const isPlace = path => path.split('/').find(Boolean) === PLACE_FOLDER;
  const rowOf = ({ name, x, z }) => own.find(row => row.name === name && Math.hypot(row.x - x, row.z - z) < 1) ?? null;

  function at(x, z, { last = null, within = WITHIN, keeps = KEEPS, only = () => true } = {}) {
    let inside = null,
      near = null,
      least = within;
    for (const row of rows) {
      if (!only(row)) continue;
      const { reach = 0, line } = row,
        away = line ? nearestOnLine(line, x, z).away + BESIDE : Math.hypot(row.x - x, row.z - z) - reach;
      if (away <= 0) {
        if (!inside || reach < (inside.reach ?? 0)) inside = row;
        continue;
      }
      const wins = last && slugOf(row) === slugOf(last) ? away - keeps : away;
      if (wins >= least) continue;
      least = wins;
      near = row;
    }
    const found = inside ?? near;
    return found && bySlug.get(slugOf(found));
  }
  return { rows: own, slugOf, pathOf, find, isPlace, rowOf, at };
}
