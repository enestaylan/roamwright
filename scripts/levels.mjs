/**
 * Holds the levels apart (docs/architecture.md): each is built from the ones below it, through what they give to everybody. A module is
 * given to everybody when the `index.js` of its folder, which is the folder's face, names it, or when it says a `@need`. Four things are
 * refused, and those from before the check stand in a list that may only shrink:
 *
 * - `upward`: a module that takes from a level above its own (`@level` in the opening comments), as a wall that knew of streets;
 * - `inside`: a world that takes a module of the engine that is not given to everybody, and so is the inside of some component. (The sums of
 *   `math/` are nobody's inside.)
 * - `past`: a module of the engine that takes from another folder what that folder does not give;
 * - `relayed`: a module that gives on a name another makes. Only an `index.js` does; whoever needs the name takes it from its maker.
 *
 *   node scripts/levels.mjs            checks the engine and its examples, which are worlds too
 *   node scripts/levels.mjs --lower    takes out of the list what is not imported any more
 *
 * A world checks itself with `npx roamwright check levels` (`check-world.mjs`).
 * @module
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { walkAstNodes, walkFiles } from './module-graph.mjs';

const { parseYaml } = createRequire(import.meta.url)('../tools/yaml.cjs');

/** The levels from the lowest up. A world and the page round it are one floor each. */
export const LEVELS = ['matter', 'part', 'whole', 'place', 'world', 'page'];

const PACKAGE = 'roamwright/',
  SUMS = `${PACKAGE}math/`;
const DECLARATIONS = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression']);
const LIST_HEAD = `# What is from before the check of the levels (roamwright's scripts/levels.mjs), each to be mended: \`upward\` is from a level above,
# \`inside\` a module of the engine that a world takes though its folder's face does not name it and it says no @need, \`past\` one that another
# folder takes so, \`relayed\` a name a module gives on that another makes. Never added to: \`--lower\` takes out what is gone.
`;
const TO_DO = {
  upward: 'pass it in from above, or move what both need down a level; if the level it says is wrong, say the right one',
  inside:
    "take the component it belongs to, or make it public in the engine: name it in its folder's index.js, or say @level, @need and its smallest example in its opening comment",
  past: "take what its folder gives, or make it a part of the face: name it in the folder's index.js",
  relayed: 'take the export out, and import the name where it is needed from the module that makes it',
};
const slashes = path => path.split(sep).join('/');

const modulesOf = (root, folders) =>
  folders
    .flatMap(folder => (statSync(join(root, folder)).isDirectory() ? walkFiles(join(root, folder)) : [join(root, folder)]))
    .filter(file => file.endsWith('.js'))
    .sort();

// What a module says of itself in its opening comment: its level, and whether a world may take it by itself.
function faceOf(file) {
  const opening = readFileSync(file, 'utf8').match(/^\s*(\/\*\*[\s\S]*?\*\/)/)?.[1] ?? '';
  return { level: opening.match(/^\s*\* @level +(\w+)/m)?.[1] ?? null, open: /^\s*\* @need +\S/m.test(opening) };
}

// The modules a folder's index.js names, or null where the folder has none and so no inside.
function givenBy(folder) {
  const index = join(folder, 'index.js');
  if (!existsSync(index)) return null;
  return new Set([...readFileSync(index, 'utf8').matchAll(/ from '(\.[^']+)'/g)].map(([, path]) => resolve(folder, path)));
}

// The paths a module imports, lazily or not, with the line of each.
function importsOf(file, parse) {
  const found = [];
  for (const node of walkAstNodes(parse(readFileSync(file, 'utf8'), { sourceType: 'module', ecmaVersion: 'latest', locations: true })))
    if (DECLARATIONS.has(node.type) && typeof node.source?.value === 'string')
      found.push({ path: node.source.value, line: node.loc.start.line });
  return found;
}

// The names a module gives on and does not make, with the line of each.
function relayedBy(file, parse) {
  const { body } = parse(readFileSync(file, 'utf8'), { sourceType: 'module', ecmaVersion: 'latest', locations: true }),
    taken = new Set(body.flatMap(node => (node.type === 'ImportDeclaration' ? node.specifiers.map(({ local }) => local.name) : [])));
  return body.flatMap(node => {
    const line = node.loc.start.line;
    if (node.type === 'ExportAllDeclaration') return [{ name: '*', line }];
    if (node.type !== 'ExportNamedDeclaration') return [];
    return node.specifiers
      .filter(({ local }) => node.source || taken.has(local.name))
      .map(({ exported }) => ({ name: exported.name ?? exported.value, line }));
  });
}

/**
 * Finds the imports that pass a level by, and the names a module gives on for another.
 *
 * @param {object} o
 * @param {string} o.root The repository that is checked.
 * @param {string} o.engine Where the engine lies, seen from `root`.
 * @param {(source: string, options: object) => object} o.parse An ESTree parser (`acorn.parse`).
 * @param {string[]} [o.modules=[]] Folders of `root` whose modules say their level: none of them may import upward.
 * @param {string[]} [o.worlds=[]] Folders and modules of `root` that are worlds: they take from the engine what a face names or what says a need.
 * @returns {{ upward: Map<string, string>, inside: Map<string, string>, past: Map<string, string>, relayed: Map<string, string>, absent: Map<string, string> }} What is told
 *   in the list, and where it stands first; `absent` are the engine's modules a world names that this engine has not.
 */
export function levelsPassed({ root, engine, parse, modules = [], worlds = [] }) {
  const upward = new Map(),
    inside = new Map(),
    past = new Map(),
    relayed = new Map(),
    absent = new Map(),
    faces = new Map(),
    given = new Map(),
    // what stands straight in one of the folders serves all of it, and the sums of math/ everybody
    open = [...modules.map(folder => resolve(root, folder)), resolve(root, engine)],
    face = file => {
      if (!faces.has(file)) faces.set(file, existsSync(file) ? faceOf(file) : { level: null, open: true }); // (what is not there, the build tells)
      return faces.get(file);
    },
    told = (list, key, file, line) => list.has(key) || list.set(key, `${slashes(relative(root, file))}:${line}`),
    high = file => LEVELS.indexOf(face(file).level),
    namedBy = folder => {
      if (!given.has(folder)) given.set(folder, givenBy(folder));
      return given.get(folder);
    },
    isPublic = target => basename(target) === 'index.js' || face(target).open || !!namedBy(dirname(target))?.has(target),
    reachesIn = (file, target) => {
      const folder = dirname(target);
      if (folder === dirname(file) || open.includes(folder) || basename(file) === 'index.js') return false;
      if (slashes(relative(resolve(root, engine), target)).startsWith('math/')) return false;
      return namedBy(folder) !== null && !isPublic(target);
    };
  for (const file of modulesOf(root, modules).map(module => resolve(module))) {
    if (basename(file) !== 'index.js')
      for (const { name, line } of relayedBy(file, parse)) told(relayed, `${slashes(relative(root, file))}!${name}`, file, line);
    for (const { path, line } of importsOf(file, parse)) {
      const target = path.startsWith('.') ? resolve(dirname(file), path) : null;
      if (!target) continue;
      if (high(file) >= 0 && high(target) > high(file))
        told(upward, `${slashes(relative(root, file))} > ${slashes(relative(root, target))}`, file, line);
      if (reachesIn(file, target)) told(past, slashes(relative(root, target)), file, line);
    }
  }
  for (const file of modulesOf(root, worlds))
    for (const { path, line } of importsOf(file, parse)) {
      if (!path.startsWith(PACKAGE) || !path.endsWith('.js') || path.startsWith(SUMS)) continue;
      const name = path.slice(PACKAGE.length),
        target = resolve(root, engine, name);
      if (!existsSync(target)) told(absent, name, file, line);
      else if (!isPublic(target)) told(inside, name, file, line);
    }
  return { upward, inside, past, relayed, absent };
}

const listText = list =>
  LIST_HEAD +
  Object.entries(list)
    .map(([rule, keys]) => (keys.length ? `${rule}:\n${keys.map(key => `  - ${key}\n`).join('')}` : `${rule}: []\n`))
    .join('');

/**
 * Runs the check, and tells what is new since the list was written.
 *
 * @param {object} o As `levelsPassed` takes, and:
 * @param {string} o.list The list of what was there before, seen from `root`. Where there is none yet, `--start` writes it.
 * @param {string[]} [o.args=[]] `--lower` takes out of the list what is gone; nothing puts anything in.
 * @param {{ log: Function, error: Function }} [o.out=console]
 * @returns {number} 0, or 1 where a level is passed by.
 */
export function runLevels({ list: path, args = [], out = console, ...reading }) {
  const file = join(reading.root, path),
    { absent, ...found } = levelsPassed(reading),
    write = list => writeFileSync(file, listText(list));
  // a list lowered beside an engine that lacks what the world names (an older one, say) would lose rows that are still true
  if (absent.size && args.some(arg => arg === '--lower' || arg === '--start')) {
    for (const [name, place] of absent)
      out.error(`levels: ${place}: ${name} is not in the engine at ${reading.engine}: the list is left as it is`);
    return 1;
  }
  if (args.includes('--start')) {
    if (existsSync(file)) throw new Error(`${path} is there already: it may only shrink (--lower)`);
    write(Object.fromEntries(Object.entries(found).map(([rule, keys]) => [rule, [...keys.keys()].sort()])));
  }
  const before = existsSync(file) ? parseYaml(readFileSync(file, 'utf8')) : {},
    kept = {};
  let fresh = 0,
    gone = 0;
  for (const [rule, keys] of Object.entries(found)) {
    const allowed = before[rule] ?? [];
    kept[rule] = allowed.filter(key => keys.has(key));
    gone += allowed.length - kept[rule].length;
    for (const [key, place] of keys) {
      if (allowed.includes(key)) continue;
      fresh++;
      out.error(`levels: ${place}: ${rule}: ${key}. To do: ${TO_DO[rule]}.`);
    }
  }
  if (fresh) return 1;
  if (args.includes('--lower')) write(kept);
  const left = Object.values(kept).reduce((sum, keys) => sum + keys.length, 0);
  out.log(
    `levels: nothing new that passes a level by; ${left} from before are left` +
      (gone && !args.includes('--lower') ? ` (${gone} fewer than kept: --lower takes that in)` : ''),
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { parse } = await import('acorn');
  process.exitCode = runLevels({
    root: fileURLToPath(new URL('../', import.meta.url)),
    engine: '.',
    parse,
    modules: ['geometry', 'math', 'motion', 'rendering', 'runtime'],
    worlds: ['examples'],
    list: 'scripts/levels.yaml',
    args: process.argv.slice(2),
  });
}
