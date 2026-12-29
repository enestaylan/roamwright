/**
 * One thing a page keeps for its tab: for the page that comes after it, or for itself when it is loaded again. It is gone with the tab, and a
 * browser that refuses storage only means that nothing was kept.
 *
 * ```js
 * const kept = new Map(),
 *   store = { getItem: key => kept.get(key) ?? null, setItem: (key, text) => kept.set(key, text), removeItem: key => kept.delete(key) },
 *   sought = createTabNote({ key: 'haven:sought', getStorage: () => store });
 * sought.keep({ name: 'the mill', room: 'loft' }); // before the page is left
 * console.log(sought.take(({ room }) => room === 'cellar')); // null: it is for another room, and stays
 * console.log(sought.take(({ room }) => room === 'loft').name, sought.read()); // the mill null
 * ```
 *
 * @level page
 * @need something that the next page of the tab, or this one loaded again, still knows
 * @module
 */

/**
 * @template Kept
 * @param {object} options
 * @param {string} options.key What it is kept under, for all pages of the site.
 * @param {() => ({ getItem: (key: string) => string | null, setItem: (key: string, text: string) => void, removeItem: (key: string) => void } | null | undefined)} [options.getStorage]
 *   Where: the browser's storage of the tab.
 * @returns {{ keep: (what: Kept) => void, read: () => Kept | null, take: (isMeant?: (what: Kept) => boolean) => Kept | null, drop: () => void }}
 *   `keep` keeps what JSON can write, in the stead of what was there; `read` gives it and leaves it; `take` gives it and forgets it, but leaves
 *   what is not meant for the asker; `drop` forgets it.
 */
export function createTabNote({ key, getStorage = () => globalThis.sessionStorage }) {
  // what is refused, or not ours to read, counts as nothing kept
  function ask(work) {
    try {
      return work(getStorage()) ?? null;
    } catch {
      return null;
    }
  }
  const read = () => ask(storage => JSON.parse(storage.getItem(key))),
    drop = () => void ask(storage => storage.removeItem(key));
  return {
    keep: what => void ask(storage => storage.setItem(key, JSON.stringify(what))),
    read,
    take(isMeant = () => true) {
      const kept = read();
      if (kept === null || !isMeant(kept)) return null;
      drop();
      return kept;
    },
    drop,
  };
}
