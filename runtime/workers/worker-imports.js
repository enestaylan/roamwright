/**
 * Lets the worker of a page without a bundler load modules that name others as the page's import map does (`three`): the map does not
 * reach into a worker.
 *
 * @level matter
 * @module
 */

const NAMED = /(\bfrom\s*|^\s*import\s*)(['"])([^'"\n]+)\2/gm,
  BY_PATH = /^(\.{0,2}\/|[a-z]+:)/,
  COMMENT = /^\s*(\*|\/\/|\/\*)/;

// Whether the line at this place of a text is one of a comment: an example there names modules too, often its own.
const isTold = (text, at) => COMMENT.test(text.slice(text.lastIndexOf('\n', at - 1) + 1, text.indexOf('\n', at) + 1 || undefined));

/**
 * Prepares a worker's script: every module below it that names one of `imports`, itself or through what it imports, is given anew with
 * the names written out as addresses; all others are loaded from where they are.
 *
 * @param {string|URL} entry The worker's module.
 * @param {Record<string, string|URL>} imports What the names stand for; one that ends with `/` stands for a folder, as in an import map.
 * @returns {Promise<string>} What `new Worker(address, { type: 'module' })` takes. It holds for as long as the page does.
 */
export async function workerImports(entry, imports) {
  const asked = new Map(),
    folders = Object.keys(imports).filter(name => name.endsWith('/')),
    // where a name leads that is no path, or null for one nobody told of
    leadsTo = name => {
      if (Object.hasOwn(imports, name)) return imports[name];
      const folder = folders.find(each => name.startsWith(each));
      return folder ? new URL(name.slice(folder.length), imports[folder]) : null;
    };

  // The address a module is loaded from: its own, or that of its text with the names written out.
  function addressOf(url) {
    if (!asked.has(url)) asked.set(url, prepare(url));
    return asked.get(url);
  }

  async function prepare(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`workerImports: ${url}: ${answer.status}`);
    const text = await answer.text(),
      names = new Set(
        Array.from(text.matchAll(NAMED))
          .filter(({ index }) => !isTold(text, index))
          .map(found => found[3]),
      ),
      now = new Map();
    let changed = false;
    await Promise.all(
      Array.from(names, async name => {
        const byPath = BY_PATH.test(name);
        if (!byPath && !leadsTo(name)) return; // (a word in a comment, or a name the worker will miss by itself)
        const own = byPath ? new URL(name, url).href : String(new URL(leadsTo(name), url)),
          address = byPath || !Object.hasOwn(imports, name) ? await addressOf(own) : own;
        if (address !== own || !byPath) changed = true;
        now.set(name, address);
      }),
    );
    if (!changed) return url;
    const written = text.replace(NAMED, (all, before, quote, name, at) =>
      now.has(name) && !isTold(text, at) ? before + quote + now.get(name) + quote : all,
    );
    return URL.createObjectURL(new Blob([written], { type: 'text/javascript' }));
  }

  return addressOf(String(entry));
}
