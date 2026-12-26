/**
 * Lets a page of text, a map or a list open at once, while the world behind it waits to be built until something asks for it.
 *
 * ```js
 * const pages = createPageFirst({
 *   pageKinds: ['map', 'wiki'],
 *   raise: async (land, path) => (console.log('raising ' + land, path), true),
 * });
 * console.log(pages.isPage('map'), pages.isPage('location/mill')); // true false: the map needs no world behind it
 * ```
 *
 * @level page
 * @need a page of text or a map that opens at once, with the world raised only when it is needed
 * @module
 */

import { parseRoutePath } from '../pages/url-router.js';

/**
 * Pages that open before any land is raised, and the one land raised the first time something needs it.
 *
 * A world's reading pages (its map, its list of events, its encyclopaedia) need nothing of a land to be read, so an address of
 * one opens over the title at once instead of waiting behind a loading bar for a land the visitor may never enter. A land is
 * raised only when the visitor travels: a place, a scene, a person to find. The first such need raises its land; every need
 * while that land rises waits on the same raise (two raises would build two lands), and once a land stands every need resolves
 * at once, for travel from there to another land is the world's own. A raise that fails is forgotten, so the next need tries
 * again.
 *
 * @param {object} options
 * @param {Iterable<string>} options.pageKinds The first segments of the addresses that are pages (`'map'` for `map` and
 *   `map/...`); every other address needs a land.
 * @param {(land: string, path: string | null) => Promise<boolean>} options.raise Raises `land` and arrives at `path` (or at the
 *   land's own opening when `path` is null); resolves true once the land stands and false if it could not be raised.
 * @returns {{ isPage: (path: string) => boolean, opens: (path: string) => boolean, stands: () => boolean,
 *   need: (land: string, path?: string | null) => Promise<boolean>, landRaised: () => void }}
 *   `isPage(path)`: the address is a page; `opens(path)`: it can be followed as things stand (a page, or any address once a land
 *   stands); `stands()`: a land has been raised; `need(land, path)`: raises `land` for `path` unless a land stands or rises,
 *   resolving true once one stands and false if the raise failed; `landRaised()`: records a land the world raised its own way
 *   (a button on its title, an address of a place), so no need raises another.
 */
export function createPageFirst({ pageKinds, raise }) {
  const kinds = new Set(pageKinds);
  let standing = false,
    rising = null; // the promise of the one land being raised, until it stands or fails

  const isPage = path => kinds.has(parseRoutePath(path ?? '').kind);

  function need(land, path = null) {
    if (standing) return Promise.resolve(true);
    if (!rising) {
      // Called at once, not on a later tick, so a raise begun by a click still runs inside the visitor's gesture (a world may
      // wake its sound there); a raise that throws at once rejects like one that fails later.
      let raised;
      try {
        raised = Promise.resolve(raise(land, path));
      } catch (error) {
        raised = Promise.reject(error);
      }
      rising = raised.then(
        stood => {
          standing = stood === true;
          rising = null;
          return standing;
        },
        error => {
          rising = null; // forgotten, so the next need raises again
          throw error;
        },
      );
    }
    return rising;
  }

  return {
    isPage,
    opens: path => standing || isPage(path),
    stands: () => standing,
    need,
    landRaised: () => {
      standing = true;
    },
  };
}
