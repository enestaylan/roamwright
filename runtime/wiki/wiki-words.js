/**
 * The words a wiki's page says of itself, in English. A world in another language, or with other names for things, gives its own.
 * @module
 *
 * ```js
 * const words = { ...WIKI_WORDS, close: 'Schließen' };
 * ```
 *
 * @level page
 * @need a wiki in another language
 */

/** Each may be replaced by the `words` of a wiki; those with a number or a name in them are functions. */
export const WIKI_WORDS = Object.freeze({
  title: 'Wiki',
  close: 'Close',
  kinds: 'Parts of the wiki',
  lists: 'Lists',
  search: 'Look something up…',
  found: (/** @type {number} */ count) => (count === 1 ? '1 article' : `${count} articles`),
  searched: (/** @type {string} */ query) => `Everything that answers to “${query}”.`,
  nothing: 'Nothing here answers to that.',
  empty: 'Nothing is written here yet.',
  opening: 'Opening…',
  failed: 'The articles did not arrive. Close this and open it to try again.',
  missing: 'There is no such page. Look it up here.',
  unwritten: 'A longer article is still to be written.',
  back: (/** @type {string} */ list) => `‹ ${list}`,
  also: (/** @type {string} */ names) => `Also called ${names}`,
  more: (/** @type {number} */ count) => `${count} more`,
  links: 'Named here',
  backlinks: 'Linked from',
  sources: 'Told in',
  travel: 'Go there',
  onMap: 'Show on the map',
});
