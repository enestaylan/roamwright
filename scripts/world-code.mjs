/**
 * Tells what a world has written for itself that any world could use, so that it is built in the engine instead. A piece of code
 * is the world's own when it names something of that world (a person, a place, one of its scenes) or takes some of its data.
 * What does neither is told in three cases, each counted in lines of code:
 *
 * - `whole`: a module that names nothing and takes nothing of the world in all its length, nor says which passage of a book, page
 *   of a plan or the like it was made after (`source`);
 * - `shared`: a function several modules of the world take from another, which names and takes nothing: a kit in the making;
 * - `copied`: a function that stands word for word in several modules, whatever its values are called there.
 *
 * A function that does nothing but hand this world's values to one of the engine's is an adapter, and is what should be left here:
 * it is told only where it is copied.
 *
 * What was there before the check is kept as a list of counts, file by file, and a count may only fall, but for the few lines a
 * mend takes. A world runs it with `npx roamwright check code` (`check-world.mjs`).
 * @module
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { walkAstNodes, walkFiles } from './module-graph.mjs';
import { countPlaces, listText, lowered, readList } from './readable.mjs';

/** The three cases, each with what to do about it. The keys are the names the kept counts are written under. */
export const CASES = Object.freeze({
  whole: 'build it in the engine, with parameters for what may differ, and leave here only the values this world gives it',
  shared: 'build the function in the engine beside its kin, and take it from there',
  copied: 'write it once; where any world could use it, once in the engine',
});

/** The fewest lines of code a function has to have to be told: what is shorter only passes values on. */
export const LEAST_LINES = 8;

/** How many lines a kept count may be passed by before it is told, so that a mend in old code is no fault. A world without a list has none. */
export const MEND_LINES = 12;

/** How many modules besides its own have to take a function for it to count as shared. */
export const LEAST_USERS = 2;

const DICTIONARY = '/usr/share/dict/words';
const NAME_FIELDS = ['name', 'title', 'where', 'sub', 'who'];
const LONGEST_SPLIT = 4; // letters of the shortest word that can be a name: fewer turn up in any identifier

const LIST_HEAD = `# How many lines of each file name nothing of this world and take none of its data, from before the check (roamwright's
# scripts/world-code.mjs). Written by the check, never by hand: a count may only fall. \`--lower\` takes in what has fallen.
`;

const STEERS = /^(?:For|While|DoWhile|If|Switch|Try)/; // statements that make a function more than one call

const slashes = path => path.split(sep).join('/');
const isFunction = node => /Function(?:Declaration|Expression)$/.test(node?.type ?? '');
const wordsOf = text =>
  text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .match(/[\p{L}]+/gu) ?? [];

// Whether a word, or what it is a form of (houses, raising, setting), stands in a dictionary.
function isKnownWord(word, dictionary) {
  const forms = [word];
  if (word.endsWith('s')) forms.push(word.slice(0, -1));
  if (word.endsWith('es')) forms.push(word.slice(0, -2));
  if (word.endsWith('ies')) forms.push(word.slice(0, -3) + 'y');
  for (const ending of ['ing', 'ed', 'er']) {
    if (!word.endsWith(ending) || word.length < ending.length + 3) continue;
    const stem = word.slice(0, -ending.length);
    forms.push(stem, stem + 'e');
    if (stem.at(-1) === stem.at(-2)) forms.push(stem.slice(0, -1));
  }
  return forms.some(form => dictionary.has(form));
}

/**
 * Gathers the names only this world has from its data: every word with a capital in the text of a naming field (`name: '…'`)
 * that is no word of the language.
 *
 * @param {string | string[]} data The folder of the world's data modules, or several folders and modules.
 * @param {object} [options]
 * @param {string[]} [options.fields=['name', 'title', 'where', 'sub', 'who']] The fields of the data that hold names.
 * @param {string[]} [options.more=[]] Names to add: those no field holds, or that are also ordinary words.
 * @param {string} [options.dictionary='/usr/share/dict/words'] A file of ordinary words, one a line. Where it is missing every
 *   word with a capital counts as a name, so that the check tells less, never more.
 * @returns {Set<string>} The names, in small letters.
 */
export function properNames(data, { fields = NAME_FIELDS, more = [], dictionary = DICTIONARY } = {}) {
  const known = new Set(existsSync(dictionary) ? readFileSync(dictionary, 'utf8').toLowerCase().split('\n') : []),
    names = new Set(more.map(name => name.toLowerCase())),
    held = new RegExp(`\\b(?:${fields.join('|')})\\s*:\\s*(['"\`])(.*?)\\1`, 'g');
  for (const file of [data].flat().flatMap(path => (statSync(path).isDirectory() ? walkFiles(path) : [path]))) {
    if (!file.endsWith('.js')) continue;
    for (const [, , text] of readFileSync(file, 'utf8').matchAll(held)) {
      for (const [found] of text.matchAll(/\p{Lu}[\p{Ll}]{3,}/gu)) {
        const word = found.toLowerCase();
        if (!isKnownWord(word, known)) names.add(word);
      }
    }
  }
  return names;
}

// Whether a function's whole body is one call of something from a package (`packaged` holds the names taken from one), so that all it
// does is to give the engine this world's values.
function isAdapter(node, packaged) {
  const making = isFunction(node) || node.type === 'ArrowFunctionExpression' ? node : node.declarations?.[0]?.init,
    [only, more] = making?.body?.type === 'BlockStatement' ? making.body.body : [making?.body];
  if (!only || more) return false;
  let call = only.expression ?? only.argument ?? only;
  while (call.type === 'AwaitExpression' || call.type === 'MemberExpression') call = call.argument ?? call.object;
  return call.type === 'CallExpression' && packaged.has(call.callee.name) && ![...walkAstNodes(only)].some(({ type }) => STEERS.test(type));
}

// The names a declaration makes, those it takes out of an object or a list too: `const { origin: AT, ...rest } = HARBOUR`.
function namesIn(pattern) {
  if (!pattern) return [];
  if (pattern.type === 'Identifier') return [pattern.name];
  const inner = pattern.properties?.map(({ value, argument }) => value ?? argument) ??
    pattern.elements ?? [pattern.left ?? pattern.argument];
  return inner.flatMap(namesIn);
}

// The lines of `source` between two places that hold code: neither blank nor all comment.
function codeLines(source, start, end) {
  let count = 0,
    inComment = false;
  for (const raw of source.slice(start, end).split('\n')) {
    const line = raw.trim();
    if (inComment) {
      inComment = !line.includes('*/');
      continue;
    }
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('/*')) {
      inComment = !line.includes('*/');
      continue;
    }
    count++;
  }
  return count;
}

// A function's text with its names numbered in the order they come, so that two that differ in names alone are the same.
function shapeOf(node, source) {
  const numbers = new Map(),
    names = [...walkAstNodes(node)].filter(({ type }) => type === 'Identifier').sort((a, b) => a.start - b.start);
  let text = '',
    at = node.start;
  for (const { name, start, end } of names) {
    if (start < at) continue; // a shorthand property holds one identifier twice
    if (!numbers.has(name)) numbers.set(name, numbers.size);
    text += source.slice(at, start) + '$' + numbers.get(name);
    at = end;
  }
  return (text + source.slice(at, node.end)).replace(/\s+/g, ' ');
}

// What a module says at its top: each statement with the names it makes, those it uses, and whether it is the world's own.
function readModule(text, { parse, isNamed, isData, targetOf, source = null }) {
  const comments = [],
    tree = parse(text, { sourceType: 'module', ecmaVersion: 'latest', locations: true, onComment: comments }),
    sourced = source ? comments.filter(({ value }) => source.test(value)) : [],
    taken = new Map(), // each name a module takes from another of the world: that module and the name it has there
    foreign = new Set(), // the taken names that are the world's data
    packaged = new Set(), // the names taken from a package
    parts = [],
    exported = new Map();
  let named = false,
    before = 0; // where the statement above ends: what is written between is said of this one
  for (const statement of tree.body) {
    const isSourced = sourced.some(({ start }) => start >= before && start < statement.start);
    before = statement.end;
    if (statement.type === 'ImportDeclaration') {
      named ||= isSourced;
      const from = statement.source.value,
        target = targetOf(from),
        ofWorld = target !== null && (isData(target) || isNamed(target));
      named ||= ofWorld;
      for (const { local, imported } of statement.specifiers) {
        if (target === null) packaged.add(local.name);
        else taken.set(local.name, { target, name: imported?.name ?? 'default' });
        if (ofWorld || isNamed(local.name)) foreign.add(local.name);
      }
      continue;
    }
    if (statement.type === 'ExportNamedDeclaration' && !statement.declaration) {
      for (const { local, exported: outside } of statement.specifiers) exported.set(outside.name, local.name);
      continue;
    }
    const made = statement.declaration ?? statement,
      makes = made.type === 'VariableDeclaration' ? made.declarations.flatMap(({ id }) => namesIn(id)) : [made.id?.name],
      uses = new Set();
    let own = false;
    for (const node of walkAstNodes(statement)) {
      if (node.type === 'Identifier') {
        uses.add(node.name);
        own ||= isNamed(node.name);
      } else if (node.type === 'Literal' && typeof node.value === 'string') own ||= isNamed(node.value);
      else if (node.type === 'TemplateElement') own ||= isNamed(node.value.raw);
    }
    if (statement.declaration) for (const name of makes) if (name) exported.set(name, name);
    const isMaker = made.type === 'ClassDeclaration' || isFunction(made) || made.declarations?.some(({ init }) => isFunction(init));
    named ||= isSourced && !parts.length; // what stands above the first thing a module makes is said of the whole
    parts.push({
      names: makes.filter(Boolean),
      isSourced,
      uses,
      own: own || [...uses].some(name => foreign.has(name)),
      isMaker: Boolean(isMaker),
      isAdapter: Boolean(isMaker) && isAdapter(made, packaged),
      line: statement.loc.start.line,
      lines: codeLines(text, statement.start, statement.end),
      node: made,
    });
  }
  // what is made of a thing of the world's is the world's too
  for (let changed = true; changed; ) {
    changed = false;
    const owned = new Set(parts.filter(({ own }) => own).flatMap(({ names }) => names));
    for (const part of parts) {
      if (part.own || ![...part.uses].some(name => owned.has(name) && !part.names.includes(name))) continue;
      part.own = changed = true;
    }
  }
  return { text, tree, parts, taken, packaged, exported, named: named || parts.some(({ own }) => own) };
}

/**
 * @typedef {object} WorldPart A statement at the top of a module.
 * @property {string[]} names The names it makes.
 * @property {boolean} own Whether it is the world's: it names or takes something of that world, or is made of what does.
 * @property {boolean} isSourced Whether the comment over it says after what it was made.
 * @property {boolean} isMaker Whether it is a function or a class.
 * @property {boolean} isAdapter Whether all it does is to hand this world's values to something of a package.
 * @property {number} line Its first line.
 * @property {number} lines Its length in lines of code.
 * @property {Set<string>} uses The names in it.
 * @property {object} node Its place in the syntax tree.
 */

/**
 * @typedef {object} WorldModule What one module of a world says at its top.
 * @property {string} text Its source.
 * @property {object} tree Its syntax tree (ESTree).
 * @property {WorldPart[]} parts What it makes.
 * @property {Map<string, { target: string, name: string }>} taken Each name it takes from another module of the world.
 * @property {Set<string>} packaged The names it takes from packages.
 * @property {Map<string, string>} exported Each name it gives out, with the name it has inside.
 * @property {boolean} named Whether anything in it is the world's own.
 */

/**
 * Reads the modules of a world, each once: tests are left out.
 *
 * @param {object} options What {@link judgeWorldCode} takes, and one more.
 * @param {string} options.root The world's repository; every path below is under it.
 * @param {(source: string, options: object) => object} options.parse An ESTree parser (`acorn.parse`).
 * @param {string[]} options.entries The folders and modules to read.
 * @param {string[]} options.data The folders and modules that hold its data.
 * @param {Set<string>} options.names Its names, in small letters ({@link properNames}).
 * @param {RegExp} [options.source] What a comment holds that says after what a thing was made.
 * @param {boolean} [options.withData=false] Whether the modules of its data are read too.
 * @returns {Map<string, WorldModule>} Each module by its path under `root`.
 */
export function readWorldModules({ root, parse, entries, data, names, source = null, withData = false }) {
  const isData = path => data.some(place => path === place || path.startsWith(`${place}/`)),
    isNamed = text => wordsOf(text).some(word => word.length >= LONGEST_SPLIT && (names.has(word) || names.has(word.replace(/s$/, '')))),
    modules = new Map();
  for (const entry of entries) {
    const path = join(root, entry);
    for (const file of statSync(path).isDirectory() ? walkFiles(path) : [path]) {
      const name = slashes(relative(root, file));
      if (!name.endsWith('.js') || name.endsWith('.test.js') || (!withData && isData(name)) || modules.has(name)) continue;
      const targetOf = from => (from.startsWith('.') ? slashes(relative(root, resolve(dirname(file), from))) : null);
      try {
        modules.set(name, readModule(readFileSync(file, 'utf8'), { parse, isNamed, isData, targetOf, source }));
      } catch (error) {
        throw new Error(`${name}: ${error.message}`, { cause: error });
      }
    }
  }
  return modules;
}

/**
 * Reads a world's modules and tells which of their functions are nobody's in particular.
 *
 * @param {object} options
 * @param {string} options.root The world's repository; every path below is under it.
 * @param {(source: string, options: object) => object} options.parse An ESTree parser (`acorn.parse`).
 * @param {string[]} options.entries The folders of its code; `.js` modules are read, tests left out.
 * @param {string[]} options.data The folders and modules that hold its data: what takes something from there is the world's own.
 * @param {Set<string>} options.names Its names, in small letters ({@link properNames}).
 * @param {RegExp} [options.source] What a comment holds that says after what a thing was made, as a chapter and line. Above a
 *   function it is said of that one, at the head of a module of all in it. A function several modules take is told all the same.
 * @returns {Map<string, Array<{ rule: string, line: number, name: string, lines: number, message: string }>>} Each module that has
 *   such functions, with every one: its case (a key of {@link CASES}), its first line, its name and its length in lines of code.
 */
export function judgeWorldCode(options) {
  const modules = readWorldModules(options),
    users = new Map(),
    shapes = new Map();
  for (const [name, { text, taken, parts }] of modules) {
    for (const { target, name: takes } of taken.values()) {
      const key = `${target}#${takes}`;
      users.set(key, (users.get(key) ?? 0) + 1);
    }
    for (const part of parts) {
      if (!part.isMaker || part.lines < LEAST_LINES) continue;
      const shape = shapeOf(part.node, text).replace(/^(?:export )?(?:async )?(?:function\*?|const|let) \$0/, '');
      if (!shapes.has(shape)) shapes.set(shape, []);
      shapes.get(shape).push({ file: name, part });
    }
  }
  const judged = new Map(),
    tell = (file, rule, part, message) => {
      if (!judged.has(file)) judged.set(file, []);
      judged.get(file).push({ rule, line: part.line, name: part.names.join(', '), lines: part.lines, message });
    },
    told = new Set();
  for (const places of shapes.values()) {
    const files = [...new Set(places.map(({ file }) => file))];
    if (files.length < 2) continue;
    for (const { file, part } of places) {
      told.add(part);
      const others = files.filter(other => other !== file);
      tell(file, 'copied', part, `stands in ${others[0]} too${others.length > 1 ? `, and in ${others.length - 1} more` : ''}`);
    }
  }
  for (const [file, { parts, exported, named }] of modules) {
    for (const part of parts) {
      if (told.has(part) || part.own || !part.isMaker || part.isAdapter || part.lines < LEAST_LINES) continue;
      if (!named) {
        if (part.isSourced) continue;
        tell(file, 'whole', part, 'names nothing of this world and takes none of its data, nor does its module');
        continue;
      }
      const taken = [...exported].filter(([, local]) => part.names.includes(local)),
        count = Math.max(0, ...taken.map(([outside]) => users.get(`${file}#${outside}`) ?? 0));
      if (count >= LEAST_USERS) tell(file, 'shared', part, `${count} modules take it, and it names nothing of this world`);
    }
  }
  return judged;
}

/**
 * Counts what was told in lines of code.
 *
 * @param {ReturnType<typeof judgeWorldCode>} judged What {@link judgeWorldCode} found.
 * @returns {Record<string, Record<string, number>>} The lines of each file by case.
 */
export function countLines(judged) {
  const counts = countPlaces(judged);
  for (const [file, places] of judged) {
    for (const rule of Object.keys(counts[file] ?? {}))
      counts[file][rule] = places.filter(place => place.rule === rule).reduce((sum, { lines }) => sum + lines, 0);
  }
  return counts;
}

const placesUnder = (judged, path) =>
  [...judged]
    .filter(([file]) => file === path || file.startsWith(`${path}/`))
    .flatMap(([file, places]) => places.map(place => [file, place]));

/**
 * Runs the check for a world and prints what it finds.
 *
 * @param {object} options What {@link judgeWorldCode} takes, and:
 * @param {string} options.root The world's repository.
 * @param {string} options.counts The path of the kept list under it.
 * @param {(name: string) => string[]} [options.hintsFor] What the engine has that sounds like a function's name, told below it.
 * @param {string[]} [options.args=[]] What it was asked for: nothing checks against the list; `--lower` takes into the list what has
 *   fallen; `--start` writes the first list; the paths of files and folders show all that is told in them, and change nothing.
 * @param {{ log: Function, error: Function }} [options.out=console] Where it prints.
 * @returns {number} 0 where nothing is worse than the list, else 1: a process's exit code.
 */
export function runWorldCode({ root, counts: listPath, hintsFor = () => [], args = [], out = console, ...reading }) {
  const judged = judgeWorldCode({ root, ...reading }),
    shown = args.filter(arg => !arg.startsWith('--'));
  if (shown.length) {
    for (const path of shown.map(given => slashes(relative(resolve(root), resolve(root, given)))))
      for (const [file, { rule, line, name, lines, message }] of placesUnder(judged, path))
        out.log(`${file}:${line}: ${rule}: ${name} (${lines} lines) ${message}`);
    return 0;
  }
  const counts = countLines(judged),
    listFile = join(root, listPath),
    write = list => writeFileSync(listFile, listText(list, { rules: CASES, head: LIST_HEAD })),
    total = list => Object.values(list).reduce((sum, cases) => sum + Object.values(cases).reduce((a, b) => a + b, 0), 0);
  if (args.includes('--start')) {
    if (existsSync(listFile)) throw new Error(`${listPath} is there already: its counts may only fall (--lower)`);
    write(counts);
    out.log(`world code: ${listPath} started with ${total(counts)} lines in ${Object.keys(counts).length} modules`);
    return 0;
  }
  const isKept = existsSync(listFile),
    mend = isKept ? MEND_LINES : 0;
  const allowed = isKept ? readList(readFileSync(listFile, 'utf8'), CASES) : {};
  let worse = 0;
  for (const [file, cases] of Object.entries(counts)) {
    for (const [rule, now] of Object.entries(cases)) {
      const most = allowed[file]?.[rule] ?? 0;
      if (now <= most + mend) continue;
      worse++;
      out.error(`world code: ${file}: ${rule}: ${now} lines any world could use, where ${most} are kept. To do: ${CASES[rule]}.`);
      for (const place of judged.get(file).filter(found => found.rule === rule)) {
        out.error(`  ${file}:${place.line}: ${place.name} (${place.lines} lines) ${place.message}`);
        for (const hint of hintsFor(place.name)) out.error(`    is it this? ${hint}`);
      }
    }
  }
  if (worse) {
    out.error(
      'world code: what is this world’s own says so, by a name of this world, by the data it takes or by what it was made after; the list is never raised',
    );
    return 1;
  }
  const kept = lowered(counts, allowed);
  if (args.includes('--lower')) write(kept);
  const fallen = total(allowed) - total(kept);
  out.log(
    `world code: nothing new that any world could use; ${total(counts)} lines left to move` +
      (fallen && !args.includes('--lower') ? ` (${fallen} fewer than kept: --lower takes that in)` : ''),
  );
  return 0;
}
