/**
 * Holds a tree of modules to the rules of `readable-rules.mjs`: each says what it is for, documents its exports and names
 * things in words. What was there before the check is kept as a list of counts for each file, and a count may only fall: a file
 * that is changed gets no worse, and a new file has none.
 *
 *   node scripts/readable.mjs                 checks Roamwright's own folders against scripts/readable-counts.yaml
 *   node scripts/readable.mjs <file or folder>...   shows every place in those that breaks a rule, and changes nothing
 *   node scripts/readable.mjs --lower         writes the counts that have fallen into the list (a release does it by itself)
 *   node scripts/readable.mjs --moved <old path> <new path>   gives a module that was renamed the counts of its old name
 *   node scripts/readable.mjs --start         writes the first list, where there is none
 *
 * A world runs it with `npx roamwright check` (`check-world.mjs`); another repository over its own folders with its own list, from its root:
 *
 *   node <roamwright>/scripts/readable.mjs --in src --counts scripts/readable-counts.yaml --start    (once)
 *   node <roamwright>/scripts/readable.mjs --in src --counts scripts/readable-counts.yaml            (in its lint)
 *
 * or through the shared `lint.sh`, with `LINT_READABLE="--in src --counts scripts/readable-counts.yaml"`. Give `--in` once for
 * each folder, and `--api` in its place for a folder whose opening comments go on an API page (they need a `@module` tag).
 * @module
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { walkFiles } from './module-graph.mjs';
import { RULES, judgeModule } from './readable-rules.mjs';

const { parseYaml } = createRequire(import.meta.url)('../tools/yaml.cjs');

/** How many places of one file and rule a failure prints; the rest are shown by a run on that file. */
const PLACES_SHOWN = 5;

const LIST_HEAD = `# How many places of each file break a rule of readable-rules.mjs, from before the check. Written by readable.mjs, never by
# hand: a count may only fall, and a file that is not here has none. \`--lower\` takes in what has fallen.
`;

const slashes = path => path.split(sep).join('/');
const isJudged = file => /\.(?:js|mjs|cjs)$/.test(file) && !/\.test\.(?:js|mjs|cjs)$/.test(file);

/**
 * Judges every module under the given files and folders; tests are left out.
 *
 * @param {string} root The repository's folder.
 * @param {object} options
 * @param {(source: string, options: object) => object} options.parse ESTree parser that takes `onComment` (`acorn.parse`).
 * @param {string[]} options.entries Files and folders under `root`; a folder is read whole.
 * @param {string[]} [options.apiEntries=[]] Those of them whose modules are on an API page, so that an opening comment needs its tag.
 * @param {Record<string, string>} [options.knownWords={}] Short forms names may use there, with their meanings.
 * @returns {Map<string, Array<{ rule: string, line: number, message: string }>>} Each module's path under `root` with the places
 *   that break a rule, an empty list for a module that breaks none.
 */
export function judgeTree(root, { parse, entries, apiEntries = [], knownWords = {} }) {
  const judged = new Map();
  for (const entry of entries) {
    const path = join(root, entry);
    const moduleTag = apiEntries.some(api => slashes(entry) === api || slashes(entry).startsWith(`${api}/`));
    for (const file of statSync(path).isDirectory() ? walkFiles(path) : [path]) {
      if (!isJudged(file)) continue;
      const name = slashes(relative(root, file));
      const options = { parse, name: basename(file, extname(file)), script: file.endsWith('.cjs'), moduleTag, knownWords };
      try {
        judged.set(name, judgeModule(readFileSync(file, 'utf8'), options));
      } catch (error) {
        throw new Error(`${name}: ${error.message}`, { cause: error });
      }
    }
  }
  return judged;
}

/**
 * Counts the broken places of a judged tree.
 *
 * @param {ReturnType<typeof judgeTree>} judged What {@link judgeTree} found.
 * @returns {Record<string, Record<string, number>>} The counts of each file by rule; a file that breaks none is not in it.
 */
export function countPlaces(judged) {
  const counts = {};
  for (const [file, places] of judged) {
    for (const { rule } of places) {
      counts[file] ??= {};
      counts[file][rule] = (counts[file][rule] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * The files and rules of which there is more than the list allows.
 *
 * @param {Record<string, Record<string, number>>} counts What is there now ({@link countPlaces}).
 * @param {Record<string, Record<string, number>>} allowed The kept list.
 * @returns {Array<{ file: string, rule: string, now: number, most: number }>} One entry for each count that rose, in the order of `counts`.
 */
export function risen(counts, allowed) {
  const found = [];
  for (const [file, rules] of Object.entries(counts)) {
    for (const [rule, now] of Object.entries(rules)) {
      const most = allowed[file]?.[rule] ?? 0;
      if (now > most) found.push({ file, rule, now, most });
    }
  }
  return found;
}

/**
 * The kept list with what has fallen taken in: no count rises, and a file that is gone or clean leaves it.
 *
 * @param {Record<string, Record<string, number>>} counts What is there now ({@link countPlaces}).
 * @param {Record<string, Record<string, number>>} allowed The kept list.
 * @returns {Record<string, Record<string, number>>} The new list.
 */
export function lowered(counts, allowed) {
  const list = {};
  for (const [file, rules] of Object.entries(allowed)) {
    for (const [rule, most] of Object.entries(rules)) {
      const now = Math.min(most, counts[file]?.[rule] ?? 0);
      if (now > 0) (list[file] ??= {})[rule] = now;
    }
  }
  return list;
}

/**
 * Writes a list as YAML, one line for each file, files and rules in a fixed order, so that two branches meet in few lines.
 *
 * @param {Record<string, Record<string, number>>} list Counts of each file by rule.
 * @param {object} [form]
 * @param {Record<string, unknown>} [form.rules=RULES] The rules it may name, by key: another check keeps a list of the same form.
 * @param {string} [form.head] The comment the file opens with, each line of it ended; this check's own by default.
 * @returns {string} The text of the file.
 */
export function listText(list, { rules = RULES, head = LIST_HEAD } = {}) {
  const lines = Object.keys(list)
    .sort()
    .map(file => {
      const counts = Object.keys(rules).filter(rule => list[file][rule]);
      return `${file}: ${counts.map(rule => `${rule} ${list[file][rule]}`).join(', ')}\n`;
    });
  return head + lines.join('');
}

/**
 * Reads what {@link listText} wrote.
 *
 * @param {string} text The text of the list.
 * @param {Record<string, unknown>} [rules=RULES] The rules it may name, by key.
 * @returns {Record<string, Record<string, number>>} Counts of each file by rule.
 */
export function readList(text, rules = RULES) {
  const list = {};
  for (const [file, counts] of Object.entries(parseYaml(text) ?? {})) {
    list[file] = Object.fromEntries(
      counts.split(', ').map(part => {
        const [rule, count] = part.split(' ');
        if (!(rule in rules) || !(Number(count) > 0)) throw new Error(`the list of counts has no such entry as "${part}" (${file})`);
        return [rule, Number(count)];
      }),
    );
  }
  return list;
}

// The lines of a file this branch changed since it left `main`, uncommitted ones too; null where git cannot tell.
function changedLines(root, file) {
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const changed = new Set();
    for (const [, from, count] of git('diff', '-U0', git('merge-base', 'HEAD', 'main').trim(), '--', file).matchAll(
      /^@@ .*?\+(\d+)(?:,(\d+))?/gm,
    )) {
      for (let line = Number(from); line < Number(from) + Number(count ?? 1); line++) changed.add(line);
    }
    return changed.size ? changed : null;
  } catch {
    return null;
  }
}

// What a failure prints of one file and rule: how many too many, the places (those on changed lines first) and what to do.
function describeRise({ file, rule, now, most }, places, root) {
  const changed = changedLines(root, file);
  const ordered = [...places].sort((a, b) => (changed?.has(b.line) ?? 0) - (changed?.has(a.line) ?? 0));
  const lines = [`${file}: ${rule}: ${now}, and at most ${most} ${most === 1 ? 'is' : 'are'} allowed. To do: ${RULES[rule]}.`];
  for (const { line, message } of ordered.slice(0, PLACES_SHOWN)) {
    lines.push(`  ${file}:${line}: ${message}${changed?.has(line) ? ' (a line changed here)' : ''}`);
  }
  if (ordered.length > PLACES_SHOWN) lines.push(`  and ${ordered.length - PLACES_SHOWN} more: name the file to see them all`);
  return lines;
}

const total = counts => Object.values(counts).reduce((sum, rules) => sum + Object.values(rules).reduce((a, b) => a + b, 0), 0);

// Roamwright's own folders: the five of its API, and what is read beside them.
const ENGINE = {
  root: fileURLToPath(new URL('../', import.meta.url)),
  api: ['index.js', 'geometry', 'math', 'motion', 'rendering', 'runtime'],
  others: ['examples', 'scripts', 'tools'],
  counts: 'scripts/readable-counts.yaml',
};

// Reads the command line: which tree, which list, and what is asked.
function readArguments(args) {
  const asked = { inside: [], api: [], counts: '', args: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--in') asked.inside.push(args[++i]);
    else if (args[i] === '--api') asked.api.push(args[++i]);
    else if (args[i] === '--counts') asked.counts = args[++i];
    else if (args[i].startsWith('--') && !['--lower', '--start', '--moved'].includes(args[i]))
      throw new Error(`no such option as ${args[i]}`);
    else asked.args.push(args[i]);
  }
  const own = !asked.inside.length && !asked.api.length;
  if (own && asked.counts) throw new Error('--counts needs --in or --api with the folders it counts');
  if (!own && !asked.counts) throw new Error('--in and --api need --counts with the list of that repository');
  const api = own ? ENGINE.api : asked.api;
  return {
    ...asked,
    root: own ? ENGINE.root : process.cwd(),
    apiEntries: api,
    entries: [...api, ...(own ? ENGINE.others : asked.inside)],
    counts: own ? ENGINE.counts : asked.counts,
  };
}

// The parser: the engine's own, or where the engine has none installed beside it, the one of the repository it checks.
const parserOf = root => import('acorn').catch(() => createRequire(join(root, 'package.json'))('acorn'));

/**
 * Runs the check over a tree of modules and prints what it finds.
 *
 * @param {object} o What {@link judgeTree} takes, and:
 * @param {string} o.root The repository's folder.
 * @param {string} o.counts The path of the kept list under it; where there is none, nothing may break a rule.
 * @param {string[]} [o.args=[]] What it was asked for (the head of this module).
 * @param {{ log: Function, error: Function }} [o.out=console] Where it prints.
 * @returns {number} 0 where nothing is worse than the list, else 1: a process's exit code.
 */
export function runReadable({ root, counts: listPath, args = [], out = console, ...reading }) {
  const isMove = args.includes('--moved'),
    named = args.filter(arg => !arg.startsWith('--')).map(file => slashes(relative(root, resolve(root, file))));
  if (named.length && !isMove) {
    for (const [file, places] of judgeTree(root, { ...reading, entries: named })) {
      for (const { line, rule, message } of places) out.log(`${file}:${line}: ${rule}: ${message}`);
    }
    return 0;
  }
  const listFile = join(root, listPath);
  const judged = judgeTree(root, reading);
  const counts = countPlaces(judged);
  const write = list => writeFileSync(listFile, listText(list));
  if (args.includes('--start')) {
    if (existsSync(listFile)) throw new Error(`${listPath} is there already: its counts may only fall (--lower)`);
    write(counts);
    out.log(`readable: ${listPath} started: ${total(counts)} places in ${Object.keys(counts).length} of ${judged.size} files`);
    return 0;
  }
  const isKept = existsSync(listFile);
  let allowed = isKept ? readList(readFileSync(listFile, 'utf8')) : {};
  if (isMove) {
    const [from, to] = named;
    if (judged.has(from) || !judged.has(to)) throw new Error(`--moved: ${from} has to be gone and ${to} there`);
    if (allowed[from]) allowed = { ...allowed, [to]: allowed[from] };
    delete allowed[from];
    write(allowed);
  }
  const worse = risen(counts, allowed);
  for (const rise of worse) {
    const places = judged.get(rise.file).filter(({ rule }) => rule === rise.rule);
    for (const line of describeRise(rise, places, root)) out.error(line.startsWith(' ') ? line : `readable: ${line}`);
  }
  if (worse.length) {
    out.error(`readable: mend these places${isKept ? `; ${listPath} only falls and is never raised` : ''}`);
    return 1;
  }
  if (args.includes('--lower') && isKept) write(lowered(counts, allowed));
  const left = total(counts);
  out.log(`readable: ${judged.size} modules, nothing worse than kept${left ? `; ${left} places left to mend` : ''}`);
  return 0;
}

async function run(given) {
  const { root, entries, apiEntries, counts, args } = readArguments(given),
    { parse } = await parserOf(root),
    asked = args.map(arg => (arg.startsWith('--') ? arg : resolve(arg)));
  if (!asked.length && !existsSync(join(root, counts))) throw new Error(`${counts} is not there: --start writes the first one`);
  return runReadable({ root, parse, entries, apiEntries, counts, args: asked });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    process.exitCode = await run(process.argv.slice(2));
  } catch (error) {
    console.error(`readable: ${error.message}`);
    process.exitCode = 2;
  }
}
