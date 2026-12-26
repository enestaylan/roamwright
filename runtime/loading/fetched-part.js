/**
 * A part of a page that is fetched when the visitor first asks for it: a wiki, a graph, an editor. The page's first load does not carry it.
 * @module
 * @level page
 * @need a part of the page that is fetched when it is first used
 */

/**
 * Makes a part that is fetched at its first use.
 *
 * What is asked while it is on its way waits, and only the last ask is done: a visitor who chose twice wants the second. A fetch that
 * failed is forgotten, so the next use fetches again.
 *
 * @template Part
 * @param {object} options
 * @param {() => Promise<Part>} options.fetch Fetches the part and makes it.
 * @param {() => Part | null} [options.here] Gives the part where it came by another way, as one made ahead in an idle moment.
 * @param {(waiting: boolean) => void} [options.onWait] Told when a wait for it begins and when it is over.
 * @param {(error: Error) => void} [options.onFail] Told why it could not be fetched; without it the error is thrown where nobody waits.
 * @param {() => boolean} [options.isWanted] Asked when the part has come: false when the visitor has gone elsewhere, and nothing is done with it.
 * @returns {{ readonly isHere: boolean, use: (ask: (part: Part) => void) => void }} `isHere`: whether the part has come. `use`: does something
 *   with it, at once when it is here.
 * @example
 * const wiki = createFetchedPart({ fetch: () => import('./my-wiki.js').then(({ makeWiki }) => makeWiki()) });
 * const openWiki = () => wiki.use(page => page.open()); // for a button
 */
export function createFetchedPart({ fetch, here = () => null, onWait, onFail, isWanted = () => true }) {
  let part = null,
    isComing = false,
    asked = null;

  async function bring() {
    isComing = true;
    onWait?.(true);
    let failure = null;
    try {
      part = await fetch();
    } catch (error) {
      failure = error;
    }
    isComing = false;
    onWait?.(false); // first, so that what tells of a failure may stand where the wait was told
    if (failure) {
      if (!onFail) throw failure;
      return onFail(failure);
    }
    if (isWanted()) asked(part);
  }

  const isHere = () => !!(part ??= here());
  return {
    get isHere() {
      return isHere();
    },
    use(ask) {
      if (isHere()) return ask(part);
      asked = ask;
      if (!isComing) bring();
    },
  };
}
