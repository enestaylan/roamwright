/**
 * Lets the workers of a page without a bundler load modules that name others as the page's import map does (`three`), since the map does not
 * reach into a worker, and lets them all start at once, whatever they are made of.
 *
 * @level matter
 * @module
 */

const NAMED = /(\bfrom\s*|^\s*import\s*)(['"])([^'"\n]+)\2/gm,
  BY_PATH = /^(\.{0,2}\/|[a-z]+:)/;

/**
 * Prepares a worker's script: every module below it is given anew from its text, with the names of `imports` written out as addresses. The page asks for
 * each module once, and however many workers it starts, they ask the network for none of them again: a browser refuses a page some thousands of
 * requests at a time, which a dozen workers of a few hundred modules pass, and then a worker does not start.
 *
 * @param {string|URL} entry The worker's module.
 * @param {Record<string, string|URL>} imports What the names stand for; what they lead to is loaded from where it is.
 * @returns {Promise<string>} What `new Worker(address, { type: 'module' })` takes. It holds for as long as the page does.
 */
export async function workerImports(entry, imports) {
  const asked = new Map();

  // The address of a module's text, with the names written out.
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
    await Promise.all(
      Array.from(names, async name => {
        const byPath = BY_PATH.test(name);
        if (!byPath && !Object.hasOwn(imports, name)) return; // (a word in a comment, or a name the worker will miss by itself)
        now.set(name, byPath ? await addressOf(new URL(name, url).href) : String(new URL(imports[name], url)));
      }),
    );
    const written = text.replace(NAMED, (all, before, quote, name) => (now.has(name) ? before + quote + now.get(name) + quote : all));
    return URL.createObjectURL(new Blob([written, `\n//# sourceURL=${url}\n`], { type: 'text/javascript' }));
  }

  return addressOf(String(entry));
}
