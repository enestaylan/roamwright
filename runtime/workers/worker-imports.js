/**
 * Lets the workers of a page without a bundler load modules that name others as the page's import map does (`three`), since the map does not
 * reach into a worker, and lets them all start at once, whatever they are made of.
 *
 * ```js
 * const start = async () => new Worker(await workerImports('/world-worker.js', { three: '/three.module.js' }), { type: 'module' });
 * ```
 *
 * @level matter
 * @need a worker that can import Three.js on a page without a bundler
 * @module
 */

const NAMED = /(\bfrom\s*|^\s*import\s*|\bimport\(\s*)(['"])([^'"\n]+)\2/gm,
  BY_PATH = /^(\.{0,2}\/|[a-z]+:)/,
  COMMENT = /^\s*(\*|\/\/|\/\*)/;

// Whether the line at this place of a text is one of a comment: an example there names modules too, often its own.
const isTold = (text, at) => COMMENT.test(text.slice(text.lastIndexOf('\n', at - 1) + 1, text.indexOf('\n', at) + 1 || undefined));

/**
 * Prepares a worker's script: every module below it is given anew from its text, with the names of `imports` written out as addresses. The page asks for
 * each module once, and however many workers it starts, they ask the network for none of them again: a browser refuses a page some thousands of
 * requests at a time, which a dozen workers of a few hundred modules pass, and then a worker does not start. What a module loads only when it is asked to
 * (`import('./later.js')`) is prepared with the rest; the modules may not import one another in a ring.
 *
 * @param {string|URL} entry The worker's module.
 * @param {Record<string, string|URL>} imports What the names stand for; what they lead to is loaded from where it is. One that ends with `/` stands for a
 *   folder, as in an import map: its modules are given anew too.
 *   Modules that name each other in a circle are refused: an address is known only when the text is written, and so neither could be written first.
 * @returns {Promise<string>} What `new Worker(address, { type: 'module' })` takes. It holds for as long as the page does.
 */
export async function workerImports(entry, imports) {
  const asked = new Map(),
    waits = new Map(), // by module, those it waits for
    folders = Object.keys(imports).filter(name => name.endsWith('/')),
    // where a name leads that is no path, or null for one nobody told of
    leadsTo = name => {
      if (Object.hasOwn(imports, name)) return imports[name];
      const folder = folders.find(each => name.startsWith(each));
      return folder ? new URL(name.slice(folder.length), imports[folder]) : null;
    };

  // Whether a module waits for another, itself or by those it waits for. Two that wait for each other would wait for ever.
  function isWaiting(url, other, seen = new Set()) {
    if (url === other) return true;
    if (seen.has(url)) return false;
    seen.add(url);
    return Array.from(waits.get(url) ?? []).some(each => isWaiting(each, other, seen));
  }

  // The address of a module's text, with the names written out.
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
    await Promise.all(
      Array.from(names, async name => {
        const byPath = BY_PATH.test(name);
        const address = byPath ? new URL(name, url).href : leadsTo(name) && String(new URL(leadsTo(name), url));
        if (!address) return; // (a name the worker will miss by itself)
        if (Object.hasOwn(imports, name)) return void now.set(name, address);
        if (isWaiting(address, url)) throw new Error(`workerImports: ${url} and ${address} name each other in a circle`);
        waits.set(url, (waits.get(url) ?? new Set()).add(address));
        now.set(name, await addressOf(address));
      }),
    );
    const written = text.replace(NAMED, (all, before, quote, name, at) =>
      now.has(name) && !isTold(text, at) ? before + quote + now.get(name) + quote : all,
    );
    return URL.createObjectURL(new Blob([written, `\n//# sourceURL=${url}\n`], { type: 'text/javascript' }));
  }

  return addressOf(String(entry));
}
