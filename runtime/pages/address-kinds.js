/**
 * What the addresses of a world mean, each kind told in a few words: what one names, what opens it, whether one comes to it through the dark and
 * where it sets the visitor down. `scene/the-last-bell` is of the kind `scene`. An old address is read as the one it leads to now, and one that names nothing says so
 * in the way of its kind, before a land is raised for it. Worker-safe.
 *
 * ```js
 * const scenes = [{ id: 'bell', title: 'The last bell' }];
 * const kinds = createAddressKinds(
 *   {
 *     scene: {
 *       find: ({ is }) => scenes.find(({ id, title }) => is(id, title)),
 *       open: scene => console.log(`plays ${scene.title}`),
 *       missing: () => console.log('no such scene'),
 *       isDark: true,
 *     },
 *     map: { open: ({ kind }) => console.log(`opens the ${kind}`) },
 *   },
 *   { leadsOn: path => (path === 'film/bell' ? 'scene/the-last-bell' : path) },
 * );
 * kinds.open('film/bell'); // plays The last bell
 * kinds.open('scene/nothing'); // no such scene
 * ```
 *
 * @level page
 * @need addresses of a world's own beside its places: scenes, panels, articles, and the old ones that lead on
 * @module
 */
import { defaultSlug, parseRoutePath } from './url-router.js';

/**
 * @typedef {ReturnType<typeof parseRoutePath> & { path: string }} ReadAddress An address in its parts, and whole.
 */

/**
 * Takes what they mean.
 *
 * @param {Record<string, { open: (found: any, address: ReadAddress, more?: any) => void, find?: (address: ReadAddress) => any, missing?: (address: ReadAddress) => void,
 *   isDark?: boolean | ((found: any) => boolean), spot?: (found: any, land: string) => object | null }>} kinds By the first word of the address: `find` gives what it names, and nothing if there is no such
 *   thing (the address itself is given to the others where a kind has no `find`); `open` goes there; `missing` says that there is none; `isDark`, that one comes to it through
 *   the dark; `spot`, where on a land it sets the visitor down.
 * @param {object} [options]
 * @param {(path: string) => string} [options.leadsOn] Where an address leads now: that of a room that is shut or a scene that is gone, to the place it was in.
 * @param {(text: string) => string} [options.slugOf=defaultSlug] How a name is written in an address.
 * @returns {{ open: (path: string, more?: any) => boolean, isMissing: (path: string) => boolean, isDark: (path: string) => boolean, spotOf: (path: string, land: string) => object | null }} `open` goes where
 *   an address leads, or says that it leads nowhere, and is false for one of no kind; `isMissing`: whether it names what is not there.
 */
export function createAddressKinds(kinds, { leadsOn = path => path, slugOf = defaultSlug } = {}) {
  function read(asked) {
    const path = leadsOn(asked),
      address = { ...parseRoutePath(path, slugOf), path },
      told = Object.hasOwn(kinds, address.kind ?? '') ? kinds[address.kind] : null,
      found = told && (told.find ? (told.find(address) ?? null) : address);
    return { address, told, found };
  }
  const isMissing = path => {
    const { told, found } = read(path);
    return !!told && !found;
  };
  return {
    isMissing,
    open(path, more) {
      const { address, told, found } = read(path);
      if (!told) return false;
      if (found) told.open(found, address, more);
      else told.missing?.(address);
      return true;
    },
    isDark(path) {
      const { told, found } = read(path);
      return !!found && (typeof told.isDark === 'function' ? told.isDark(found) : !!told.isDark);
    },
    spotOf(path, land) {
      const { told, found } = read(path);
      return (found && told.spot?.(found, land)) || null;
    },
  };
}
