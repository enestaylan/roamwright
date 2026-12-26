/**
 * Names a site's parts so that a build which changed one of them sends, and a visitor fetches, little more than that one.
 * @module
 */

// Every part lies in one folder for all builds, under the name of its content. That alone would not hold: a part names the parts it
// imports, so a new name in one is new content in all that import it, and theirs in turn. Some sixty parts are shared by hundreds.
// So a page asks for a widely shared part by a word that lasts (`~1f0c22`), and the page's import map says which file the word is today.
// A worker has no import map: what a worker loads names files, and only there does one change still pass from part to part.
import { createHash } from 'node:crypto';
import { posix } from 'node:path';

const STATIC = /\b(?:from|import)\s*(["'])([^"'\n]+?)\1/g;
const DYNAMIC = /\bimport\(\s*(["'])([^"'\n]+?)\1/g;
// a file named by its address (`new URL("./worker.js", import.meta.url)`), or in a list of what to preload, there without a folder
const NAMED = /(["'])(\.{1,2}\/[\w.%/-]+\.(?:js|css)|[\w%.-]+-[0-9a-f]{8,}\.js)\1/g;

const digest = text => createHash('sha256').update(text).digest('hex');

/** How a file names another: by an import as it loads, by one it makes later, or as a text for the page to use. */
function namesIn(path, code, known) {
  const found = new Map(); // what stands in the code -> { target, kind }
  const note = (kind, spec) => {
    const target = posix.join(posix.dirname(path), spec);
    if (known.has(target) && !(found.get(spec)?.kind === 'static')) found.set(spec, { target, kind });
  };
  for (const [, , spec] of code.matchAll(NAMED)) note('named', spec);
  for (const [, , spec] of code.matchAll(DYNAMIC)) note('dynamic', spec);
  for (const [, , spec] of code.matchAll(STATIC)) note('static', spec);
  return found;
}

function closure(roots, next) {
  const seen = new Set();
  const queue = [...roots];
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    queue.push(...next(path));
  }
  return seen;
}

/**
 * What a worker may load: all its script leads to, by imports at once and later. Only a module the page starts with is not followed so
 * far, though a worker holds it too: what such a module imports later is mostly the page's (every scene and place), so of the ones in the
 * worker's own reach that is taken in, and of those reached by way of them only what they import at once. And no worker loads by such a
 * way a file that needs, as it loads, a part the page starts with and the worker has not: that is the page's own, with its document.
 */
function loadedByWorkers(files, names, { page, workers }) {
  const of = (path, ...kinds) => [...names.get(path).values()].filter(({ kind }) => kinds.includes(kind)).map(({ target }) => target);
  const pages = closure(page, path => of(path, 'static'));
  const follow = path => of(path, ...(pages.has(path) ? ['static'] : ['static', 'dynamic']));
  const own = closure(workers, follow);
  const needsPage = path => [...closure([path], from => of(from, 'static'))].some(needed => pages.has(needed) && !own.has(needed));
  const lent = paths => paths.filter(path => own.has(path) || !needsPage(path));
  return closure([...own, ...lent([...own].flatMap(path => of(path, 'dynamic')))], path => lent(follow(path)));
}

/**
 * Gives each file of a built world its lasting address.
 *
 * @example
 * const { addresses, code, words } = nameParts({
 *   files: new Map([['app/main.js', { code, home: 'src/main.js', folder: 'parts', name: 'main' }], …]),
 *   page: ['app/main.js'],
 *   workers: ['app/worker.js'],
 * });
 * // addresses.get('app/main.js') === 'parts/main-0f3a….js'; words: { '~1f0c22': 'parts/part-77ab….js', … }
 *
 * @param {object} options
 * @param {Map<string, { code: string, home: string, folder: string, name: string, address?: string }>} options.files The files by the path
 *   they name each other with. `home` is what stays the same of a file from build to build (the first of its source modules): each file has
 *   its own. `folder` and `name` begin its address; one with an `address` has been named by its content already and keeps it.
 * @param {string[]} options.page What the page loads first.
 * @param {string[]} options.workers The workers' scripts.
 * @param {number} [options.sharedBy=10] So many files must ask for a part before it has a word. Fewer make the map longer, which every
 *   visit reads, and spare few names.
 * @returns {{ addresses: Map<string, string>, code: Map<string, string>, words: Record<string, string>, imports: Map<string, string[]>,
 *   workerParts: Set<string> }} The address of each file; the text of each, by its address; the words with the address each stands for; what
 *   each imports as it loads, by addresses; the files, by the path given, that a worker may load.
 */
export function nameParts({ files, page, workers, sharedBy = 10 }) {
  const names = new Map([...files].map(([path, { code }]) => [path, namesIn(path, code, files)]));
  const workerParts = loadedByWorkers(files, names, { page, workers });
  // A preload list is the page's alone, in whatever file it stands.
  const byWord = (path, kind, spec) => (kind === 'named' ? !spec.startsWith('.') : !workerParts.has(path));

  const askers = new Map();
  for (const [path, found] of names) {
    const asked = new Set([...found].filter(([spec, { kind }]) => byWord(path, kind, spec)).map(([, { target }]) => target));
    for (const target of asked) askers.set(target, (askers.get(target) ?? 0) + 1);
  }
  const wordOf = new Map();
  const homes = new Map();
  for (const [path, { home }] of files) {
    if (homes.has(home)) throw new Error(`${path} and ${homes.get(home)} have one home, ${home}`);
    homes.set(home, path);
    if ((askers.get(path) ?? 0) >= sharedBy) wordOf.set(path, '~' + digest(home).slice(0, 6));
  }
  if (new Set(wordOf.values()).size < wordOf.size) throw new Error('two parts have one word');

  const written = (path, addressOf) => {
    const { code } = files.get(path);
    const found = names.get(path);
    const swap = (whole, quote, spec) => {
      const asked = found.get(spec);
      if (!asked) return whole;
      const inside = whole.startsWith('import(') ? 'dynamic' : /^["']/.test(whole) ? 'named' : 'static';
      const word = byWord(path, inside, spec) && wordOf.get(asked.target);
      return whole.replace(quote + spec + quote, () => quote + (word || addressOf(asked.target, spec)) + quote);
    };
    // the imports first: the texts that are left are addresses and lists
    const parts = [];
    let at = 0;
    for (const match of code.matchAll(
      new RegExp(`${STATIC.source}|${DYNAMIC.source.replace('\\1', '\\3')}|${NAMED.source.replace('\\1', '\\5')}`, 'g'),
    )) {
      parts.push(code.slice(at, match.index), swap(match[0], match[1] ?? match[3] ?? match[5], match[2] ?? match[4] ?? match[6]));
      at = match.index + match[0].length;
    }
    return parts.join('') + code.slice(at);
  };

  // A file's name is made of its own text and of all it leads to by files' names; two that lead to each other are no trouble so.
  const own = new Map();
  const leads = new Map();
  for (const path of files.keys()) {
    const to = new Set();
    const text = written(path, target => {
      to.add(target);
      return `\0${files.get(target).home}\0`;
    });
    own.set(path, digest(`${files.get(path).home}\0${text}`));
    leads.set(path, to);
  }
  const addresses = new Map();
  const taken = new Set();
  for (const [path, { folder, name, address }] of files) {
    const all = [...closure([path], from => leads.get(from))].map(reached => own.get(reached)).sort();
    const given = address ?? `${folder}/${name}-${digest(own.get(path) + all.join('')).slice(0, 10)}${posix.extname(path)}`;
    if (taken.has(given)) throw new Error(`two files have one address, ${given}`);
    taken.add(given);
    addresses.set(path, given);
  }
  const code = new Map();
  for (const [path, address] of addresses) {
    const from = posix.dirname(address);
    code.set(
      address,
      written(path, (target, spec) => {
        const relative = posix.relative(from, addresses.get(target));
        return spec.startsWith('.') && !relative.startsWith('.') ? './' + relative : relative;
      }),
    );
  }
  const words = Object.fromEntries([...wordOf].map(([path, word]) => [word, addresses.get(path)]).sort());
  const imports = new Map(
    [...names].map(([path, found]) => [
      addresses.get(path),
      [...new Set([...found.values()].filter(({ kind }) => kind === 'static').map(({ target }) => addresses.get(target)))],
    ]),
  );
  return { addresses, code, words, imports, workerParts };
}

/**
 * The words the files under `addresses` use and `words` does not know, and the files they name that are not there: none in a whole site.
 *
 * @param {Map<string, string>} code The text of each file, by its address.
 * @param {Record<string, string>} words The page's words.
 * @returns {string[]} What is missing, each with the file that asks for it.
 */
export function missingParts(code, words) {
  const missing = Object.entries(words).flatMap(([word, address]) => (code.has(address) ? [] : [`${word}: ${address}`]));
  for (const [address, text] of code) {
    for (const [, , spec] of [...text.matchAll(STATIC), ...text.matchAll(DYNAMIC)]) {
      if (
        spec.startsWith('~') ? !Object.hasOwn(words, spec) : /^\.{1,2}\//.test(spec) && !code.has(posix.join(posix.dirname(address), spec))
      )
        missing.push(`${address}: ${spec}`);
    }
  }
  return missing;
}
