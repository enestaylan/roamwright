/**
 * Tells the browser which modules a part of the page will want, so that they load side by side and not one after another.
 *
 * ```js
 * const preload = createModulePreloader('https://haven.example/app/main.js');
 * preload(['./map.js', './map-sheets.js']); // once: asked for again, nothing is added
 * ```
 *
 * @level page
 * @need the files of a part fetched side by side, before it asks for them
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
