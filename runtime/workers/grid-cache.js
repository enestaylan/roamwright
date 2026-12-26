/**
 * Keeps grids of numbers that take long to work out (heights, wear, shade) in the browser between visits, and throws them away when
 * the code that made them changes.
 *
 * ```js
 * const kept = createGridCache({ database: 'my-world', store: 'grids', revisions: { heights: '3f2a' }, hintPrefix: 'my-world-' }),
 *   heights = new Float32Array(256);
 * if (!(await kept.takeKept('heights', [heights]))) kept.keep('heights', [heights]); // worked out before it is kept
 * ```
 *
 * @level matter
 * @need numbers that took long to work out, kept in the browser between visits
 * @module
 */

/**
 * Persist typed grid arrays in IndexedDB. A synchronous hint lets a consumer start computing immediately on a cold visit. A missing
 * hint is always safe.
 *
 * @param {object} options
 * @param {string} options.database Name of the IndexedDB database.
 * @param {string} options.store Name of the store in it.
 * @param {Record<string, string> | null} options.revisions A mark for each grid by name: a grid is thrown away only when its own
 *   mark changes. One without a mark is not kept, and with null none is.
 * @param {string} options.hintPrefix Start of the local storage keys that say, without waiting, whether a grid is kept.
 * @returns {object} `hasKept(name)` answers at once; `takeKept(name, arrays)` fills the arrays and tells whether it could; `keep`
 *   stores them. None of them throws where the browser refuses storage.
 */
export function createGridCache({ database, store, revisions, hintPrefix }) {
  const revisionOf = name => !!revisions && Object.hasOwn(revisions, name) && revisions[name];

  function open() {
    return new Promise(resolve => {
      try {
        const request = indexedDB.open(database, 1);
        let blocked = false;
        request.onupgradeneeded = () => request.result.createObjectStore(store);
        request.onblocked = () => {
          blocked = true;
          resolve(null);
        };
        request.onerror = () => resolve(null);
        request.onsuccess = () => {
          if (blocked) request.result.close();
          else resolve(request.result);
        };
      } catch {
        resolve(null);
      }
    });
  }

  function hasKept(name) {
    try {
      const revision = revisionOf(name);
      return !!revision && localStorage.getItem(hintPrefix + name) === revision;
    } catch {
      return false;
    }
  }

  async function takeKept(name, arrays) {
    const revision = revisionOf(name);
    if (!revision) return false;
    const database = await open();
    if (!database) return false;
    try {
      const kept = await new Promise((resolve, reject) => {
        const request = database.transaction(store).objectStore(store).get([name, revision]);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (
        !Array.isArray(kept) ||
        kept.length !== arrays.length ||
        !kept.every(
          (cachedArray, i) =>
            ArrayBuffer.isView(cachedArray) && cachedArray.constructor === arrays[i].constructor && cachedArray.length === arrays[i].length,
        )
      )
        return false;
      arrays.forEach((array, i) => array.set(kept[i]));
      return true;
    } catch {
      return false;
    } finally {
      database.close();
    }
  }

  async function keep(name, arrays) {
    const revision = revisionOf(name);
    if (!revision) return;
    const database = await open();
    if (!database) return;
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(store, 'readwrite');
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
        const records = transaction.objectStore(store);
        const keys = records.getAllKeys();
        keys.onsuccess = () => {
          for (const key of keys.result) if (key[0] === name && key[1] !== revision) records.delete(key); // this grid's older copies
        };
        records.put(arrays, [name, revision]);
      });
      localStorage.setItem(hintPrefix + name, revision);
    } catch {
      // A refused or full store can be retried on the next visit.
    } finally {
      database.close();
    }
  }

  return { hasKept, takeKept, keep };
}
