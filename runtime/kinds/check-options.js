/**
 * The options of a call that makes much at once: tells an author of a name that is not there, and settles what each part of a whole is:
 * the engine's own, the engine's own by other options, the author's instead, or none.
 *
 * ```js
 * checkOptions('createWorld', { hous: [] }, ['houses', 'roads']);
 * // createWorld: there is no option "hous" (did you mean "houses"?), only: houses, roads
 *
 * const makeMap = partOf('createWorld', 'map', { key: 'KeyM' }, options => createWorldMap(options), ['key', 'mini']);
 * const map = makeMap?.({ land, places }); // null where the part is `false`
 * ```
 * ```js
 * const options = checkOptions('createMill', { sails: 4 }, ['sails', 'height']);
 * ```
 *
 * @level matter
 * @need a function of my own that tells an author of an option it does not know
 * @module
 */
import { allowedEdits, editDistance } from './nearest-word.js';

const isPlain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const told = value => (typeof value === 'string' ? `"${value}"` : Array.isArray(value) ? 'a list' : String(value));

/**
 * Tells of a name that is not there: the one that was probably meant, and all there are.
 *
 * @param {string} what What the name was given as: `option`, `field`.
 * @param {string} name
 * @param {ReadonlyArray<string>} allowed The names there are.
 * @returns {string} In one line.
 */
export function tellUnknown(what, name, allowed) {
  const letters = Math.max(1, allowedEdits(name.length)),
    [near] = allowed
      .map(each => ({ each, far: editDistance(name.toLowerCase(), each.toLowerCase(), letters) }))
      .filter(({ far }) => far <= letters)
      .sort((a, b) => a.far - b.far);
  return `there is no ${what} "${name}"${near ? ` (did you mean "${near.each}"?)` : ''}, only: ${[...allowed].join(', ')}`;
}

/**
 * Checks that every option given is one there is.
 *
 * @param {string} call The function the options were given to.
 * @param {object} given
 * @param {ReadonlyArray<string>} allowed The names there are.
 * @returns {object} The options, all known.
 * @throws {TypeError} In one line: the name, the one that was probably meant, and all there are.
 */
export function checkOptions(call, given, allowed) {
  if (!isPlain(given)) throw new TypeError(`${call}: takes its options as an object (it is ${told(given)})`);
  const unknown = Object.keys(given).find(name => !allowed.includes(name));
  if (unknown !== undefined) throw new TypeError(`${call}: ${tellUnknown('option', unknown, allowed)}`);
  return given;
}

/**
 * Settles a part of a whole from what its author gave: nothing or `true` for the engine's own, an object for the engine's own by those
 * options, a function that makes another in its stead, `false` for none.
 *
 * @param {string} call The function that makes the whole.
 * @param {string} name The part's name among its options.
 * @param {boolean | object | Function | undefined} given
 * @param {(options: object) => *} make Makes the engine's own from the whole's options and the author's over them.
 * @param {ReadonlyArray<string>} [allowed] The options the part takes; not checked here if not given.
 * @returns {((options?: object) => *) | null} Makes the part from what the whole has for it; null for none.
 * @throws {TypeError} In one line, for anything else and for an option that is not there.
 */
export function partOf(call, name, given, make, allowed) {
  if (given === false) return null;
  if (given === undefined || given === true) return (options = {}) => make(options);
  if (typeof given === 'function') return (options = {}) => given(options);
  if (!isPlain(given))
    throw new TypeError(`${call}: ${name} is false, true, its options or a function that makes it (it is ${told(given)})`);
  if (allowed) checkOptions(`${call}, ${name}`, given, allowed);
  return (options = {}) => make({ ...options, ...given });
}
