/**
 * Tells the browser which modules a part of the page will want, so that they load side by side and not one after another.
 *
 * ```js
 * const preload = createModulePreloader('https://example.org/scripts/main.js');
 * preload(['town.js', 'crowd.js']);
 * ```
 *
 * @level matter
 * @need the scripts of a part asked for side by side, before they are wanted
 * @module
 */

/**
 * Preload dependency URLs once per loader, relative to the caller's module. A name that begins with `~` is a word of the page's import map
 * (scripts/lasting-parts.mjs), and the map says which file it is.
 *
 * @param {string} base The address the files are relative to (`import.meta.url`).
 * @param {Document} [document=globalThis.document] The page the links are added to.
 * @param {(word: string) => string} [resolve=import.meta.resolve] Asks the page's import map for the address of a word.
 * @returns {(files: string[]) => void} Asks for the files; one asked for before is not asked for again.
 */
export function createModulePreloader(base, document = globalThis.document, resolve = word => import.meta.resolve(word)) {
  const requested = new Set();
  return files => {
    for (const file of files) {
      const url = file.startsWith('~') ? resolve(file) : new URL(file, base).href;
      if (requested.has(url)) continue;
      const link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = url;
      document.head.appendChild(link);
      requested.add(url);
    }
  };
}
