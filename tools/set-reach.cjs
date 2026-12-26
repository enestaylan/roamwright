/**
 * Which sets a change can alter. A set (the props and buildings of a place or a story, raised as it is come to) is declared by a call that
 * names it, the place it stands at and what builds it: `addSet('mill', 'river', 40, () => import('./mill.js'))`. It is reached through that:
 * the module the declaration fetches (or the one a builder it names was imported from), every file that module imports, statically or as it
 * runs, and those files' imports in turn. A registry many sets lead back to that only joins the change's new modules to its lists (`joinsOf`)
 * reaches none, nor do they through it. A change outside `src/` that is not a document or a test (a package, a build script), or any change
 * of the engine, reaches every set. Declarations written in a loop have their ids in the data it goes through.
 *
 *   const { setReach, run } = setReachOf({ call: 'addSet', front: 'src/world/lands.js' });
 *   setReach({ tree: '.', base: 'main', compare: [{ address: 'place/river', only: ['mill', 'weir'] }] });   // { changed: ['mill'], ... }
 *
 * `set-own.mjs` asks the other way round: which sets are a change's own.
 * @module
 */
'use strict';
const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');
const { askGit } = require('./git-answers.cjs');
const { changedCode } = require('./same-code.cjs');
const {
  DYNAMIC_IMPORT,
  JS,
  SCRIPT_URL,
  STATIC_IMPORT,
  argumentsOf,
  blank,
  closeParen,
  inside,
  loopAround,
  onlyFor,
} = require('./source-scan.cjs');

/**
 * @typedef {object} SetWords How a world writes its sets, and what of its checkout is no part of its page.
 * @property {string} [call='addSet'] The function that declares one. Its first argument is the set's id.
 * @property {number} [place=1] Which argument names the place it stands at, counted from 0.
 * @property {number} [load=3] Which argument builds it.
 * @property {string} [front] The module that opens every space of the world: rooms and passages lead back to it, and through it to every land,
 *   so what is behind it is not built with a set.
 * @property {RegExp} [inert] Files that change nothing the page shows, beside documents, tests, tools and hidden folders.
 * @property {number} [few=12] How many sets may use a module for it to be theirs; what more use is shared.
 */

const NO_PAGE = /^(docs|tools|tests?|\.[^/]+)\/|\.md$|^\.gitignore$/;
const INERT_ENGINE = /^(test\/|examples\/|docs\/|scripts\/|tools\/|index\.html$)|\.md$|^(?!index\.js$|package\.json$)[^/]+$/;
const KEYWORDS = new Set(
  'async await const let var new return of in for if else null true false this import export function typeof void'.split(' '),
);
const IMPORT_CLAUSE = /(?:^|[^\w$])import\s+([\w$]+)?\s*,?\s*(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))?\s*[^'";]*?from\s*['"](\.[^'"]+)['"]/g;
const ENGINE_IMPORT = /(?:from|import)\s*\(?\s*['"](roamwright\/[^'"]+)['"]/g;
const HELPER = /(?:^|[^\w$.])(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?\(\s*\)\s*=>\s*(?:await\s+)?import\s*\(\s*['"](\.[^'"]+)['"]/g;
const FETCHED_NAMES = /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*await\s+import\(\s*['"](\.[^'"]+)['"]/g;
const WORD = /['"](\w+)['"]/g;
const LITERAL_ID = /^\s*['"]([A-Za-z0-9_]+)['"]\s*(?:[,)]|$)/;
// The functions a file defines itself, by name: a declaration's builder may be one of them.
const FUNCTION =
  /(?:^|[^\w$.])(?:function\s*([\w$]+)\s*\(|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|(?:\([^)]*\)|[\w$]+)\s*=>))/g;
function git(tree, args) {
  try {
    return askGit(tree, args).toString('utf8');
  } catch (e) {
    throw new Error(`git ${args.join(' ')} in ${tree}: ${String(e.stderr || e.message).trim()}`);
  }
}

/** Files whose code differs from `base` in the working tree of `tree`: committed since the merge base, uncommitted or untracked. */
function changedFiles(tree, base) {
  const fork = git(tree, ['merge-base', base, 'HEAD']).trim();
  const lines = text => text.split('\n').filter(Boolean);
  const untracked = lines(git(tree, ['ls-files', '--others', '--exclude-standard']));
  return [...new Set([...changedCode(tree, fork, lines(git(tree, ['diff', '--name-only', fork]))), ...untracked])];
}

const fileScanCache = new Map();

const callsOf = call => new RegExp(`(?<![\\w$])${call}\\(`, 'g');

/** What a file imports and whether it declares sets, read once while it stays as it is. */
function scanSourceFile(full, call) {
  const found = statSync(full);
  const hit = fileScanCache.get(full);
  if (hit?.call === call && hit.mtimeMs === found.mtimeMs && hit.size === found.size) return hit.data;
  const text = readFileSync(full, 'utf8'),
    code = blank(text, false);
  let _names = null;
  const getNames = () => (_names ??= blank(text, true));
  const hasImport = code.includes('import');
  const staticImports = [];
  const engineImports = [];
  const scriptUrls = [];
  if (hasImport || code.includes('from')) {
    for (const spec of inside(code, STATIC_IMPORT, m => m[1] ?? m[2])) staticImports.push(spec);
    if (code.includes('roamwright/')) for (const spec of inside(code, ENGINE_IMPORT, m => m[1])) engineImports.push(spec);
  }
  if (code.includes('new URL')) for (const spec of inside(code, SCRIPT_URL, m => m[1])) scriptUrls.push(spec);
  const fetched = [];
  if (hasImport) for (const m of code.matchAll(HELPER)) fetched.push([m.index, m.index + m[0].length]);
  const hasAddSet = code.includes(`${call}(`) && callsOf(call).test(code);
  const dynamicImports = [];
  if (hasImport && !hasAddSet)
    for (const m of code.matchAll(DYNAMIC_IMPORT)) {
      if (!fetched.some(([from, to]) => m.index >= from && m.index < to)) {
        dynamicImports.push({
          spec: m[1],
          onlyId: onlyFor(code, getNames(), m.index),
        });
      }
    }
  const data = {
    staticImports,
    engineImports,
    scriptUrls,
    hasAddSet,
    dynamicImports,
    // The text is kept only of the few files that declare sets, where loops and fetched modules are read from it.
    raw: hasAddSet ? { text, code } : null,
  };
  fileScanCache.set(full, { call, mtimeMs: found.mtimeMs, size: found.size, data });
  return data;
}

/**
 * The story sets of a tree and what builds each: its builder's modules, found from every declaring call under `src/`.
 * @param {string} tree The checkout.
 * @param {SetWords} how
 * @returns {{ entries: Map<string, Set<string>>, declared: Set<string>, places: Map<string, { place: string|null, file: string }>, rest: Set<string>,
 *   loops: Array<{ file: string, modules: Set<string>, words: string[], ids: string[] }>, only: Map<string, string>,
 *   importers: Map<string, Set<string>>, files: Set<string>, how: SetWords }} `entries`: set id -> the modules building it; `declared`: the ids
 *   written as literals; `places`: id -> the place it is declared at, when that is written out too, and the file; `rest`: the
 *   modules of the declarations written in a loop; `loops`: each of those with the words of the data it goes through and those
 *   that may be its sets' ids; `only`: `<file> <module>` -> the id a builder fetches that module for alone; `importers`: file ->
 *   the files importing it; `files`: every file under src/.
 */
function readSets(tree, how) {
  const { call: name, place: placeAt, load: loadAt } = how,
    calls = callsOf(name);
  const files = new Set();
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.add(path.relative(tree, full).split(path.sep).join('/'));
    }
  })(path.join(tree, 'src'));
  const resolve = (file, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
  const entries = new Map(),
    declared = new Set(),
    rest = new Set(),
    loops = [],
    only = new Map(),
    places = new Map(),
    importers = new Map();
  // The file a specifier names from `file`, when it is a file of the tree.
  const targetOf = (file, spec) => {
    const target = resolve(file, spec);
    return target !== file && files.has(target) ? target : null;
  };
  // Records that `file` imports `target`: from there a change in `target` reaches `file`.
  const link = (file, target) => {
    if (!target) return null;
    if (!importers.has(target)) importers.set(target, new Set());
    importers.get(target).add(file);
    return target;
  };
  // What a loop's declaration can name: the words of the list in its head and of the modules it comes from, or else of its file.
  const looped = (file, code, names, at, named) => {
    const head = loopAround(names, at),
      words = text => inside(text, WORD, m => m[1]);
    if (!head) return [words(code)];
    const own = words(code.slice(...head)),
      from = (names.slice(...head).match(/[\w$]+/g) ?? []).map(name => named.get(name) && targetOf(file, named.get(name))).filter(Boolean);
    if (!own.length && !from.length) return [words(code)];
    const data = from.map(module => blank(readFileSync(path.join(tree, module), 'utf8'), false)).join('\n');
    const ids = inside(data, /\bid:\s*['"](\w+)['"]/g, m => m[1]);
    return [[...own, ...words(data)], ids.length ? [...own, ...ids] : []];
  };
  for (const file of files) {
    if (!JS.test(file)) continue;
    const scan = scanSourceFile(path.join(tree, file), name);
    for (const spec of scan.staticImports) link(file, targetOf(file, spec));
    for (const spec of scan.engineImports) link(file, spec);
    for (const spec of scan.scriptUrls) link(file, targetOf(file, spec));
    if (!scan.hasAddSet) {
      for (const { spec, onlyId } of scan.dynamicImports) {
        const target = link(file, targetOf(file, spec));
        if (target && onlyId) only.set(`${file} ${target}`, onlyId);
      }
      continue;
    }
    const { text, code } = scan.raw;
    const names = blank(text, true);
    const hasImport = code.includes('import');
    // The modules a declaration fetches are its set's builders, read below: not imports of the declaring file, which would
    // make every set built in that file follow a change to any other set's builder.
    const fetched = [];
    if (hasImport) for (const m of code.matchAll(HELPER)) fetched.push([m.index, m.index + m[0].length]);
    // A builder named in a declaration is either fetched there, or a helper of the file that fetches it, or imported by it.
    const named = new Map();
    for (const m of code.matchAll(HELPER)) named.set(m[1], m[2]);
    for (const m of code.matchAll(FETCHED_NAMES)) for (const name of m[1].split(',')) named.set(name.trim(), m[2]);
    for (const m of code.matchAll(IMPORT_CLAUSE)) {
      const spec = m[4];
      if (m[1]) named.set(m[1], spec);
      if (m[3]) named.set(m[3], spec);
      for (const part of (m[2] ?? '').split(',')) {
        const [own, local] = part.trim().split(/\s+as\s+/);
        if (own) named.set(local ?? own, spec);
      }
    }
    const functions = new Set(inside(code, FUNCTION, m => m[1] ?? m[2]));
    for (const call of code.matchAll(calls)) {
      // `function addSet(...)`: the function itself, not a set.
      if (/function\s*$/.test(code.slice(Math.max(0, call.index - 9), call.index))) continue;
      const open = call.index + call[0].length - 1;
      const close = closeParen(names, open);
      if (close === -1) continue;
      const body = names.slice(open + 1, close),
        args = argumentsOf(body),
        [loader, at] = args[loadAt] ?? [body, 0],
        from = open + 1 + at,
        builder = code.slice(from, from + loader.length);
      fetched.push([from, from + loader.length]);
      const modules = new Set(inside(builder, DYNAMIC_IMPORT, hit => targetOf(file, hit[1])));
      let local = false;
      for (const name of loader.replace(/\.[\w$]+/g, ' ').match(/[\w$]+/g) ?? []) {
        if (KEYWORDS.has(name)) continue;
        const spec = named.get(name);
        if (spec) {
          const target = targetOf(file, spec);
          if (target) modules.add(target);
        } else if (functions.has(name)) local = true;
      }
      const literal = LITERAL_ID.exec(code.slice(open + 1, close));
      const place = LITERAL_ID.exec(
        args[placeAt] ? code.slice(open + 1 + args[placeAt][1], open + 2 + args[placeAt][1] + args[placeAt][0].length) : '',
      );
      if (local || !modules.size) modules.add(file); // built where it is declared
      if (literal) {
        // A declaration whose id is written out: its own builder.
        declared.add(literal[1]);
        places.set(literal[1], { place: place?.[1] ?? null, file });
        const own = entries.get(literal[1]) ?? new Set();
        for (const module of modules) own.add(module);
        entries.set(literal[1], own);
      } else {
        // Written in a loop: the builder of every set no literal names.
        for (const module of modules) rest.add(module);
        const [words, ids = []] = looped(file, code, names, call.index, named);
        loops.push({ file, modules, words, ids: ids.length ? ids : words });
      }
    }
    if (hasImport)
      for (const m of code.matchAll(DYNAMIC_IMPORT))
        if (!fetched.some(([from, to]) => m.index >= from && m.index < to)) {
          const target = link(file, targetOf(file, m[1])),
            id = target && onlyFor(code, names, m.index);
          if (id) only.set(`${file} ${target}`, id);
        }
  }
  for (const loop of loops) loop.ids = [...new Set(loop.ids)].filter(id => !declared.has(id));
  return { entries, declared, places, rest, loops, only, importers, files, how };
}

const isInert = (file, { inert }) => NO_PAGE.test(file) || !!inert?.test(file);

/** The changed files that are part of the page. */
const sourcesOf = (changed, { files, how }) => changed.filter(file => file.startsWith('src/') && !isInert(file, how) && files.has(file));

/** The files that build with one of `from`, itself among them; what is behind the front door or a file of `not` is not followed. */
function usersOf({ importers, how }, from, not = new Set()) {
  const reached = new Set(from);
  for (const module of reached)
    if (module !== how.front) for (const user of importers.get(module) ?? []) if (!not.has(user)) reached.add(user);
  return reached;
}

/** The ids of a loop's sets a change reaches: where the builder fetches all that leads there for one id alone, that one. */
function idsReached({ importers, only }, { modules, ids }, touched, reached) {
  const asked = [...modules]
    .filter(builder => reached.has(builder))
    .flatMap(builder =>
      touched.includes(builder)
        ? [null]
        : [...reached].filter(from => importers.get(from)?.has(builder)).map(from => only.get(`${builder} ${from}`)),
    );
  return asked.every(id => ids.includes(id)) ? [...new Set(asked)] : ids;
}

/** How many declarations build with one of these files. */
const builtWith = ({ entries, loops }, reached) =>
  [...[...entries.values()], ...loops.map(loop => loop.modules)].filter(modules => [...modules].some(module => reached.has(module))).length;

/**
 * The changed registries that only join modules of the same change to their lists: every line of theirs that changed is a new one,
 * an import of a changed file or that import laid into a list (`...name,`, `name,`, `key: name,`, `Object.assign(list, name(list))`).
 * One that only a few sets lead back to is a builder's own list, and no registry.
 */
function joinsOf(tree, base, sets, touched) {
  const joins = new Set();
  const diff = git(tree, ['diff', '-U0', '--no-color', '--no-ext-diff', git(tree, ['merge-base', base, 'HEAD']).trim(), '--', 'src']);
  for (const part of diff.split(/^diff --git /m).slice(1)) {
    const file = /^\+\+\+ b\/(.*)$/m.exec(part)?.[1];
    if (!touched.includes(file) || /^new file/m.test(part)) continue;
    const lines = part
      .slice(part.indexOf('\n@@'))
      .split('\n')
      .filter(line => /^[+-]/.test(line));
    const added = lines.map(line => blank(line.slice(1), false).trim()).filter(Boolean),
      brought = new Set();
    for (const line of added) {
      const m = /^import\s+(?:\{([^}]*)\}|([\w$]+))\s+from\s+['"](\.[^'"]+)['"];?$/.exec(line);
      if (m && touched.includes(path.posix.join(path.posix.dirname(file), m[3])))
        for (const name of (m[1] ?? m[2]).split(','))
          brought.add(
            name
              .trim()
              .split(/\s+as\s+/)
              .pop(),
          );
    }
    const laid = line => {
      const m =
        /^(?:\.\.\.|['"]?[\w$]+['"]?:\s*)?([\w$]+)(?:\([\w$., ]*\))?,$|^Object\.assign\([\w$.]+,\s*([\w$]+)(?:\([\w$., ]*\))?\);$/.exec(
          line,
        );
      return m && brought.has(m[1] ?? m[2]);
    };
    if (!brought.size || lines.some(line => line[0] === '-') || !added.every(line => /^import\s/.test(line) || laid(line))) continue;
    const users = builtWith(sets, usersOf(sets, [file]));
    if (!users || users > sets.how.few) joins.add(file);
  }
  return joins;
}

/**
 * The modules an engine's change touches, named as a world imports them (`roamwright/<path>`); the engine's own imports are added
 * to `importers`. Its index.js files, which export every module, lead nowhere.
 */
function engineTouched(engine, engineBase, importers) {
  const inert = file => !JS.test(file) || /(^|\/)index\.js$/.test(file) || INERT_ENGINE.test(file);
  const touched = changedFiles(engine, engineBase).filter(file => !inert(file));
  if (!touched.length) return [];
  for (const file of git(engine, ['ls-files', '*.js']).split('\n')) {
    if (!file || inert(file) || !existsSync(path.join(engine, file))) continue;
    const code = blank(readFileSync(path.join(engine, file), 'utf8'), false);
    for (const spec of [...inside(code, STATIC_IMPORT, m => m[1] ?? m[2]), ...inside(code, DYNAMIC_IMPORT, m => m[1])]) {
      const target = `roamwright/${path.posix.normalize(path.posix.join(path.posix.dirname(file), spec))}`;
      if (!importers.has(target)) importers.set(target, new Set());
      importers.get(target).add(`roamwright/${file}`);
    }
  }
  return touched.map(file => `roamwright/${file}`);
}

/**
 * How much each module that builds a set uses what the change from `base` (and the engine's from `engineBase`) touched. Every
 * touched module shares one point among the builders the fewest imports away from it: a creature's go to the sets that stage it,
 * a common helper's spread thin over all.
 * @returns {Array<[string, number]>} Builder and points, the most first.
 */
function reachedBuilders({ tree, base = 'main', engine = null, engineBase = 'main' }, how) {
  const sets = readSets(tree, how),
    { entries, rest, importers } = sets;
  const builders = new Set([...[...entries.values()].flatMap(own => [...own]), ...rest]),
    points = new Map();
  const changed = sourcesOf(changedFiles(tree, base), sets),
    joins = joinsOf(tree, base, sets, changed),
    touched = changed.filter(file => !joins.has(file));
  if (engine) touched.push(...engineTouched(engine, engineBase, importers));
  for (const file of touched) {
    const seen = new Set([file, ...joins]);
    for (let ring = [file]; ring.length; ) {
      const users = ring.filter(module => builders.has(module));
      for (const module of users) points.set(module, (points.get(module) ?? 0) + 1 / users.length);
      if (users.length) break;
      ring = ring.flatMap(module => [...(importers.get(module) ?? [])].filter(parent => !seen.has(parent) && seen.add(parent)));
    }
  }
  return [...points].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

/**
 * The sets a tree's change from `base` can alter, among the sets of a compare list.
 * @param {object} o
 * @param {string} o.tree The checkout carrying the change.
 * @param {string} [o.base='main'] The ref its change is measured from (the reference build's branch).
 * @param {string} [o.engine=null] The engine checkout the tree builds with, when it is one of its own.
 * @param {string} [o.engineBase='main'] The engine's ref its change is measured from.
 * @param {Array<{ address: string, only: string[] }>} o.compare The sets held on a first run, by land.
 * @returns {{ all: boolean, changed: string[], declared: string[], excused: string[] }} `changed`: the held sets the change
 *   reaches; `declared`: every set declared with a literal id; `excused`: the held sets it leaves alone.
 */
function setReach({ tree, base = 'main', engine = null, engineBase = 'main', compare }, how) {
  const sets = readSets(tree, how),
    { entries, declared, loops } = sets;
  const changed = changedFiles(tree, base);
  let all = changed.some(file => !isInert(file, how) && !file.startsWith('src/'));
  if (engine && !all) all = changedFiles(engine, engineBase).some(file => !INERT_ENGINE.test(file));
  const touchedFiles = all ? [] : sourcesOf(changed, sets),
    joins = all ? new Set() : joinsOf(tree, base, sets, touchedFiles),
    own = touchedFiles.filter(file => !joins.has(file)),
    reached = usersOf(sets, own, joins);
  const uses = modules => [...modules].some(module => reached.has(module));
  const looped = new Set(loops.filter(loop => uses(loop.modules)).flatMap(loop => idsReached(sets, loop, own, reached)));
  const touched = id => all || (declared.has(id) ? uses(entries.get(id)) : looped.has(id));
  const result = {
    all,
    changed: [],
    declared: [...declared].sort(),
    excused: [],
  };
  for (const item of compare) for (const id of item.only) touched(id) ? result.changed.push(id) : result.excused.push(id);
  return result;
}

const spec = list => list.map(item => `${item.address}:${item.only.join(',')}`).join(';');
const parse = text =>
  (text ?? '')
    .split(';')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => ({
      address: part.slice(0, part.indexOf(':')),
      only: part
        .slice(part.indexOf(':') + 1)
        .split(',')
        .filter(Boolean),
    }));

/**
 * The command line: which of the held sets a change can have altered, so that only those are compared with another build.
 *
 *   <tree> [<base ref>=main [<engine tree> [<engine base ref>=main]]] --compare=<address:id,id;address:id,...>
 *
 * Prints `compare: ` with the same list, less the sets the change leaves unchanged, and `excused: ` with those.
 * @param {SetWords} how
 * @param {string[]} words
 * @returns {number} The status to end with: 1 when git or a path fails, 2 for words that name no tree.
 */
function run(how, words = process.argv.slice(2)) {
  const flag = words.find(word => word.startsWith('--compare='));
  const [tree, base = 'main', engine = null, engineBase = 'main'] = words.filter(word => !word.startsWith('--'));
  if (!tree || !existsSync(path.join(tree, 'src'))) {
    console.error('set-reach: usage: <tree> [<base ref>=main [<engine tree> [<engine base ref>=main]]] --compare=<address:id,id;...>');
    return 2;
  }
  try {
    const compare = parse(flag?.slice('--compare='.length));
    const { changed, excused } = setReach({ tree, base, engine, engineBase, compare }, how);
    const keep = ids =>
      compare.map(({ address, only }) => ({ address, only: only.filter(id => ids.includes(id)) })).filter(({ only }) => only.length);
    console.log(`compare: ${spec(keep(changed))}`);
    console.log(`excused: ${spec(keep(excused))}`);
    return 0;
  } catch (e) {
    console.error(`FAILED: set-reach: ${e.message}`);
    return 1;
  }
}

/**
 * The questions about a world's sets, by the way it writes them.
 * @param {SetWords} [world]
 * @returns {object} `readSets(tree)`, `setReach`, `reachedBuilders`, `run(words)`, and what `set-own.mjs` and a check of cameras ask besides.
 */
function setReachOf(world = {}) {
  const how = { call: 'addSet', place: 1, load: 3, front: null, inert: null, few: 12, ...world };
  return {
    how,
    readSets: tree => readSets(tree, how),
    setReach: options => setReach(options, how),
    reachedBuilders: options => reachedBuilders(options, how),
    run: words => run(how, words),
    changedFiles,
    engineTouched,
  };
}

module.exports = { setReachOf, changedFiles, engineTouched, idsReached, joinsOf, sourcesOf, usersOf };
