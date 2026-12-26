/**
 * Data whose bulk is left out of a page's first scripts and fetched when it is asked for. A module of values exports the whole
 * of its data and, beside it, a `holdBack` of what may come later: the build (`scripts/bundle.mjs`) writes the data out
 * without those fields, puts them into a part of their own, and exports in the hold's place one that fetches the part and
 * puts the fields back into the very objects everybody holds. Read from its source, the data is whole from the start.
 *
 * Until it is back, a held text is an empty string (so its record still says it has one), and anything else held is missing.
 *
 * ```js
 * const places = { mill: { name: 'The Old Mill', desc: 'It grinds for the whole shore.' } },
 *   texts = holdBack(places, ['*.desc']); // exported beside `places`: the build puts these fields into a part of their own
 * await texts.load(); // everything is there, whether it was held or not
 * console.log(places.mill.desc, texts.whole);
 * ```
 *
 * @level page
 * @need long texts that are fetched after the page has shown
 * @module
 */

const HELD = Symbol.for('roamwright.held-back');

/**
 * Names the fields of a tree of plain data that may be fetched after the page's first scripts.
 * @param {object} root - The data: objects and arrays, exported by the same module.
 * @param {string[]} paths - Which fields, as keys joined by dots with `*` for every key: `'*.desc'`, `'*.terms.*.1'`.
 * @returns {{ whole: boolean, load: () => Promise<object> }} The hold: whether everything is there, and the promise of it.
 */
export function holdBack(root, paths) {
  return { [HELD]: { root, paths }, whole: true, load: () => Promise.resolve(root) };
}

/**
 * What a `holdBack` names, for the build; undefined for any other value.
 * @param {unknown} value
 * @returns {{ root: object, paths: string[] } | undefined}
 */
export const heldIn = value => value?.[HELD];

/**
 * Takes the named fields out of a tree, changing it.
 * @param {object} root - The tree, plain data.
 * @param {string[]} paths - As in {@link holdBack}.
 * @returns {object} What was taken, as a tree of its own holding only those fields, for {@link putBack}.
 */
export function takeOut(root, paths) {
  const rest = {};
  const take = (from, into, [key, ...more]) => {
    for (const k of key === '*' ? Object.keys(from) : key in from ? [key] : []) {
      const value = from[k];
      if (more.length) {
        if (value === null || typeof value !== 'object') continue;
        const kept = into[k] ?? {};
        take(value, kept, more);
        if (Object.keys(kept).length) into[k] = kept;
      } else {
        into[k] = value;
        if (typeof value === 'string') from[k] = '';
        else if (Array.isArray(from)) from[k] = null;
        else delete from[k];
      }
    }
  };
  for (const path of paths) take(root, rest, path.split('.'));
  return rest;
}

/**
 * Puts what {@link takeOut} took back into its tree.
 * @param {object} root - The tree, changed in place.
 * @param {object} rest - What was taken.
 * @param {string[]} paths - The same paths.
 * @returns {object} The tree, whole.
 */
export function putBack(root, rest, paths) {
  const put = (into, from, [key, ...more]) => {
    for (const k of key === '*' ? Object.keys(from) : key in from ? [key] : []) {
      if (!more.length) into[k] = from[k];
      else if (into[k] && typeof into[k] === 'object') put(into[k], from[k], more);
    }
  };
  for (const path of paths) put(root, rest, path.split('.'));
  return root;
}

/**
 * The hold a build writes in the place of a {@link holdBack}: its part is fetched once, however often it is asked for, and a
 * fetch that fails is forgotten, so the next asking tries again.
 * @param {object} root - The data, without the held fields.
 * @param {string[]} paths - The held fields.
 * @param {() => Promise<object>} fetchRest - Fetches what was taken out.
 * @returns {{ whole: boolean, load: () => Promise<object> }}
 */
export function heldRest(root, paths, fetchRest) {
  let fetching = null;
  const hold = {
    whole: false,
    load: () =>
      (fetching ??= fetchRest().then(
        rest => {
          putBack(root, rest, paths);
          hold.whole = true;
          return root;
        },
        error => {
          fetching = null;
          throw error;
        },
      )),
  };
  return hold;
}
