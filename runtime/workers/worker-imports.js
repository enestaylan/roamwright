/**
 * Lets the worker of a page without a bundler load modules that name others as the page's import map does (`three`): the map does not
 * reach into a worker. Each module is fetched once, and every worker that starts takes it from the page's memory: twenty workers of four hundred
 * modules would else ask for eight thousand files at once, which a browser refuses.
 *
 * @level matter
 * @module
 */

const NAMED = /(\bfrom\s*|^\s*import\s*)(['"])([^'"\n]+)\2/gm,
  BY_PATH = /^(\.{0,2}\/|[a-z]+:)/,
  COMMENTS = /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
  ASKS_WHERE = /\bimport\s*(\.\s*meta\b|\()/; // a module that reckons from its own address stays there

/**
 * Prepares a worker's script: every module below it is given anew, with the names it imports written out as addresses. Only one that names none of
 * `imports`, itself or through what it imports, and asks for its own address (`import.meta`, `import()`) is loaded from where it is.
 *
 * @param {string|URL} entry The worker's module.
 * @param {Record<string, string|URL>} imports What the names stand for.
 * @returns {Promise<string>} What `new Worker(address, { type: 'module' })` takes. It holds for as long as the page does.
 */
export async function workerImports(entry, imports) {
  const asked = new Map();

  // The address a module is loaded from: its own, or that of its text with the names written out.
  function addressOf(url) {
    if (!asked.has(url)) asked.set(url, prepare(url));
    return asked.get(url);
  }

  async function prepare(url) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`workerImports: ${url}: ${answer.status}`);
    const text = await answer.text(),
      names = new Set(Array.from(text.matchAll(NAMED), found => found[3])),
      now = new Map();
    let changed = false;
    await Promise.all(
      Array.from(names, async name => {
        const byPath = BY_PATH.test(name);
        if (!byPath && !Object.hasOwn(imports, name)) return; // (a word in a comment, or a name the worker will miss by itself)
        const own = byPath ? new URL(name, url).href : String(new URL(imports[name], url)),
          address = byPath ? await addressOf(own) : own;
        if (address !== own || !byPath) changed = true;
        now.set(name, address);
      }),
    );
    if (!changed && ASKS_WHERE.test(text.replace(COMMENTS, ''))) return url;
    const written = text.replace(NAMED, (all, before, quote, name) => (now.has(name) ? before + quote + now.get(name) + quote : all));
    return URL.createObjectURL(new Blob([`${written}\n//# sourceURL=${url}`], { type: 'text/javascript' }));
  }

  return addressOf(String(entry));
}
