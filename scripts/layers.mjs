// Checks application module layer boundaries, import cycles, duplicate/private imports, and unused named exports.
// Callers supply the ordered layer table and JS parser (`acorn.parse`) so Roamwright remains independent of both any world's
// folder layout and external parser packages. Run directly (`node scripts/layers.mjs`), it checks Roamwright's own modules
// for import cycles, for a folder that imports from one above it, for a folder within one of them that takes from one it may not, for
// a module that stands in no folder, for one that is nothing but a re-export, and for a name that two modules give at once.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { walkAstNodes } from './module-graph.mjs';

const MODULE_DECLARATIONS = new Set(['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression']);
const PARSE_OPTIONS = { sourceType: 'module', ecmaVersion: 'latest', locations: true };
const nameOf = node => node.name ?? node.value;
const slashes = path => path.split(sep).join('/'); // a module path as a layer table or an allowance writes it, on every system

function sourceOf(node) {
  if (!node) return null;
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : null;
  if (node.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked;
  return null;
}

// The `.js` modules under the given files and folders of `base`, as paths under it, sorted.
function modulesUnder(base, entries) {
  const files = [];
  for (const entry of entries) {
    if (statSync(join(base, entry)).isDirectory()) {
      for (const path of readdirSync(join(base, entry), { recursive: true })) files.push(join(entry, path));
    } else files.push(entry);
  }
  return files.filter(file => file.endsWith('.js')).sort();
}

// Parses one module, or records why it could not be and returns null.
function parseModule(base, file, parse, problems) {
  try {
    return parse(readFileSync(join(base, file), 'utf8'), PARSE_OPTIONS);
  } catch (error) {
    problems.push(`${file}:${error.loc?.line ?? 1}: ${error.message}`);
    return null;
  }
}

// The module a declaration's literal relative specifier names, as a path under `base`: null for a bare name, a non-literal
// path, or a declaration with no path of its own.
function targetOf(base, file, node) {
  const specifier = sourceOf(node.source);
  if (specifier === null || !specifier.startsWith('.')) return null;
  return relative(base, resolve(base, dirname(file), specifier));
}

// The import cycles of a module graph: each strongly connected component of two or more modules, its members sorted, found in
// one pass in the order of `files` (Tarjan's algorithm, with its own stack so a long chain of imports cannot overflow).
function importCycles(files, edges) {
  const order = new Map(),
    lowest = new Map(),
    stacked = new Set(),
    stack = [],
    cycles = [];
  let next = 0;
  for (const start of files) {
    if (order.has(start)) continue;
    const descent = [[start, 0]];
    while (descent.length) {
      const frame = descent[descent.length - 1],
        file = frame[0],
        out = edges.get(file);
      if (frame[1] === 0) {
        order.set(file, next);
        lowest.set(file, next++);
        stack.push(file);
        stacked.add(file);
      }
      if (frame[1] < out.length) {
        const to = out[frame[1]++].to;
        if (!order.has(to)) descent.push([to, 0]);
        else if (stacked.has(to)) lowest.set(file, Math.min(lowest.get(file), order.get(to)));
      } else {
        descent.pop();
        if (descent.length) {
          const above = descent[descent.length - 1][0];
          lowest.set(above, Math.min(lowest.get(above), lowest.get(file)));
        }
        if (lowest.get(file) === order.get(file)) {
          const members = [];
          for (let member = stack.pop(); ; member = stack.pop()) {
            stacked.delete(member);
            members.push(member);
            if (member === file) break;
          }
          if (members.length > 1) cycles.push(members.sort());
        }
      }
    }
  }
  return cycles.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

const cycleKey = members => members.map(slashes).sort().join('\n');

// One line naming each cycle's modules and one line for each import inside it. A group of `allowCycles` holds a cycle only
// while the cycle's modules are exactly its own: a cycle that grows or shrinks is reported again, and a group that matches no
// cycle is reported, so an allowance is only ever removed on purpose.
function cycleProblems(cycles, edges, allowCycles) {
  const allowed = new Map(allowCycles.map(group => [cycleKey(group), [...group].map(slashes).sort()]));
  const problems = [];
  for (const cycle of cycles) {
    const key = cycleKey(cycle);
    if (allowed.has(key)) {
      allowed.delete(key);
      continue;
    }
    problems.push(`import cycle of ${cycle.length} modules: ${cycle.join(', ')}`);
    const inside = new Set(cycle);
    for (const from of cycle) {
      for (const { to, line } of edges.get(from)) if (inside.has(to)) problems.push(`  ${from}:${line}: imports ${to}`);
    }
  }
  for (const members of allowed.values()) {
    problems.push(`allowCycles allows a cycle that is not there any more: ${members.join(', ')}`);
  }
  return problems;
}

// What is wrong with a module that only passes on what others hold: every statement an import or an export of names it did not make. That
// is an old path or a second way to the same thing. A folder's index, whose work it is to gather, may.
function passingOn(file, { body }) {
  const only =
    basename(file) !== 'index.js' &&
    body.some(({ type }) => type === 'ExportNamedDeclaration' || type === 'ExportAllDeclaration') &&
    body.every(({ type, source, declaration }) => source || (type === 'ExportNamedDeclaration' && !declaration));
  return only ? [`${slashes(file)}: only passes on what other modules hold; import those, and delete it`] : [];
}

// One line for each import from a floor above, and one for each allowance no import needs any more.
function upwardImports(edges, { floors, allowUp }) {
  const problems = [],
    unused = new Set(allowUp),
    floorOf = file => floors[file.split('/')[0]];
  for (const [from, imports] of edges) {
    const above = imports.filter(({ to }) => floorOf(to) > floorOf(from));
    for (const { to, line } of above) {
      const way = `${from} > ${to}`;
      if (!unused.delete(way) && !allowUp.includes(way)) problems.push(`${from}:${line}: imports ${to}, which stands on a floor above it`);
    }
  }
  for (const way of unused) problems.push(`allowUp allows an import that is not there any more: ${way}`);
  return problems;
}

// One line for each import from a folder within the same one that the importer's own folder may not take from. A folder's index gathers
// them all.
function strayImports(edges, families) {
  const problems = [],
    familyOf = file => dirname(file);
  for (const [from, imports] of edges) {
    if (from.endsWith('/index.js')) continue;
    const family = familyOf(from),
      whole = family.split('/')[0],
      stray = imports.filter(({ to }) => {
        const other = familyOf(to);
        return other !== family && other in families && other.startsWith(`${whole}/`) && !families[family]?.includes(other);
      });
    for (const { to, line } of stray) problems.push(`${from}:${line}: imports ${to}, and ${family}/ may not take from ${familyOf(to)}/`);
  }
  return problems;
}

// One line for each module that stands straight in a folder whose modules all have folders of their own; its `index.js` may.
const looseModules = (files, foldered) =>
  files
    .map(slashes)
    .filter(file => foldered.includes(dirname(file)) && basename(file) !== 'index.js')
    .map(file => `${file}: stands loose in ${dirname(file)}/; put it in the folder of its subject`);

// What a module gives: each name with the module it comes from and its name there, and the modules it passes on whole.
function givenBy(root, file, { body }) {
  const names = new Map(),
    whole = [],
    taken = new Map(),
    sourceOfNode = node => slashes(targetOf(root, file, node) ?? sourceOf(node.source));
  for (const node of body)
    if (node.type === 'ImportDeclaration')
      for (const { imported, local } of node.specifiers ?? [])
        if (imported) taken.set(local.name, { from: sourceOfNode(node), as: nameOf(imported) });
  for (const node of body) {
    if (node.type === 'ExportAllDeclaration' && !node.exported) whole.push(sourceOfNode(node));
    if (node.type !== 'ExportNamedDeclaration') continue;
    for (const { exported, local } of node.specifiers ?? []) {
      const own = taken.get(local.name) ?? { from: file, as: local.name };
      names.set(nameOf(exported), node.source ? { from: sourceOfNode(node), as: nameOf(local) } : own);
    }
    const { id, declarations = [] } = node.declaration ?? {};
    for (const made of [id, ...declarations.map(({ id: own }) => own)]) if (made?.name) names.set(made.name, { from: file, as: made.name });
  }
  return { names, whole };
}

// One line for each name that two modules give to an index which passes both on whole: JavaScript then gives it from neither, and says nothing.
function namesGivenTwice(given) {
  const problems = [],
    reached = new Map();
  // the module that makes what a name stands for, through all that pass it on
  const makerOf = ({ from, as }) => {
    const next = given.get(from)?.names.get(as);
    return next && next.from !== from ? makerOf(next) : `${from} ${as}`;
  };
  const allOf = file => {
    if (reached.has(file)) return reached.get(file);
    const all = new Map();
    reached.set(file, all);
    const { names = new Map(), whole = [] } = given.get(file) ?? {};
    for (const below of whole)
      for (const [name, maker] of allOf(below)) {
        const other = all.get(name) ?? maker;
        if (other !== maker && !names.has(name))
          problems.push(`${file}: ${name} is given by ${other.split(' ')[0]} and by ${maker.split(' ')[0]}, so by neither; name one anew`);
        all.set(name, maker);
      }
    for (const [name, way] of names) all.set(name, makerOf(way));
    return all;
  };
  for (const file of given.keys()) allOf(file);
  return problems;
}

/**
 * Folders in their order, as `families` of {@link checkImportCycles}: each may take from those before it.
 *
 * @param {string} whole The folder they stand in.
 * @param {string[]} order Their names, the lowest first.
 * @returns {Record<string, string[]>}
 */
export const familiesInOrder = (whole, order) =>
  Object.fromEntries(order.map((name, i) => [`${whole}/${name}`, order.slice(0, i).map(below => `${whole}/${below}`)]));

/**
 * Checks that no module under the given files and folders of `root` imports another in a cycle, that none but an `index.js` only
 * passes on what others hold, and that no index passes on two modules which give the same name, and reports each one. A cycle
 * is made of static imports and re-exports: a lazy `import()` is not an edge, being how a cycle is broken. For a source tree
 * that has no layer table, as Roamwright's own; a world's tree has {@link checkLayers}.
 *
 * @param {string} root Repository root directory.
 * @param {object} options
 * @param {(source: string, opts: object) => object} options.parse ESTree parser (e.g. `acorn.parse`).
 * @param {string[]} options.entries Files and folders relative to `root` that hold the modules; a folder is read whole.
 * @param {string[][]} [options.allowCycles=[]] Groups of module paths (as the report writes them) whose import cycle is allowed
 *   for now; a cycle is allowed only while its modules are exactly one group.
 * @param {Record<string, number>} [options.floors={}] The floor each folder of `root` stands on, 0 the lowest: a module may import from its
 *   own floor and those below. A folder that is not named is not asked.
 * @param {string[]} [options.allowUp=[]] Imports from a floor above that are allowed for now, each as `from.js > to.js`.
 * @param {Record<string, string[]>} [options.families={}] Folders within one of `root`'s folders, each with those beside it that it may
 *   import from. What stands straight in the folder that holds them may import from none; its `index.js` from all.
 * @param {string[]} [options.foldered=[]] Folders whose modules all stand in a folder within them.
 * @returns {{ count: number, problems: string[], cycles: string[][] }} The modules read, every problem, and each cycle's modules.
 */
export function checkImportCycles(root, { parse, entries, allowCycles = [], floors = {}, allowUp = [], families = {}, foldered = [] }) {
  const files = modulesUnder(root, entries),
    known = new Set(files),
    edges = new Map(files.map(file => [slashes(file), []])),
    given = new Map();
  const problems = [];
  for (const file of files) {
    const program = parseModule(root, file, parse, problems);
    if (!program) continue;
    problems.push(...passingOn(file, program));
    given.set(slashes(file), givenBy(root, slashes(file), program));
    for (const node of walkAstNodes(program)) {
      if (!MODULE_DECLARATIONS.has(node.type) || node.type === 'ImportExpression') continue;
      const target = targetOf(root, file, node);
      if (target !== null && known.has(target)) edges.get(slashes(file)).push({ to: slashes(target), line: node.loc.start.line });
    }
  }
  problems.push(
    ...upwardImports(edges, { floors, allowUp }),
    ...strayImports(edges, families),
    ...looseModules(files, foldered),
    ...namesGivenTwice(given),
  );
  const cycles = importCycles([...edges.keys()], edges);
  problems.push(...cycleProblems(cycles, edges, allowCycles));
  return { count: files.length, problems, cycles };
}

/**
 * Checks that every relative import inside `<root>/<srcDir>` points down or sideways in `layers` and none is part of an import
 * cycle, forbids duplicate static imports and `_`-prefixed private imports, and reports modules that only pass on what others
 * hold and named exports unused by any module or extra consumer directory.
 *
 * @param {string} root Repository root directory.
 * @param {object} options
 * @param {string[]} options.layers Ordered layer names from lowest to highest.
 * @param {(source: string, opts: object) => object} options.parse ESTree parser (e.g. `acorn.parse`).
 * @param {Record<string, string>} [options.entryAliases={'main.js': 'app'}] Maps top-level source filenames to a layer name.
 * @param {string[]} [options.extraConsumerDirs=['scripts']] Additional directories whose `.mjs` files count as export consumers.
 * @param {string} [options.srcDir='src'] Application source directory relative to `root`.
 * @param {string[][]} [options.allowCycles=[]] Groups of module paths (as the report writes them) whose import cycle is allowed
 *   for now; a cycle is allowed only while its modules are exactly one group.
 * @returns {{ count: number, problems: string[], cycles: string[][] }} The modules read, every problem, and each cycle's modules.
 */
export function checkLayers(
  root,
  { layers, parse, entryAliases = { 'main.js': 'app' }, extraConsumerDirs = ['scripts'], srcDir = 'src', allowCycles = [] },
) {
  const src = join(root, srcDir);
  const files = modulesUnder(src, ['.']);
  const records = new Map(files.map(file => [file, { used: new Set(), exports: new Map(), namespace: false }]));
  const edges = new Map(files.map(file => [slashes(file), []]));
  const problems = [];

  const layerOf = file => {
    const folder = file.split(sep)[0];
    return entryAliases[folder] ?? folder;
  };

  function checkFile(file, inApp) {
    const seen = new Set();
    const program = parseModule(src, file, parse, problems);
    if (!program) return;
    problems.push(...passingOn(file, program));
    for (const node of walkAstNodes(program)) {
      if (!MODULE_DECLARATIONS.has(node.type)) continue;
      const location = `${file}:${node.loc.start.line}`;
      const specifiers = node.specifiers ?? [];
      if (inApp && node.type === 'ExportNamedDeclaration') {
        for (const spec of specifiers) records.get(file).exports.set(nameOf(spec.exported), location);
      }
      if (!node.source) continue;
      const specifier = sourceOf(node.source);
      if (specifier === null) {
        if (inApp) problems.push(`${location}: use a literal module path so the layer can be checked`);
        continue;
      }
      const target = targetOf(src, file, node);
      if (target === null) continue;
      const record = records.get(target);
      if (!record) {
        if (inApp) problems.push(`${location}: cannot resolve ${specifier} to a source module`);
        continue;
      }
      if (inApp) {
        const from = layers.indexOf(layerOf(file));
        const to = layers.indexOf(layerOf(target));
        if (from < 0 || to < 0 || to > from) {
          problems.push(`${location}: ${specifier} crosses from ${layerOf(file)} to ${layerOf(target)}`);
        }
        // a lazy import is how a cycle is broken: only what runs when the modules are evaluated makes one
        if (node.type !== 'ImportExpression') edges.get(slashes(file)).push({ to: slashes(target), line: node.loc.start.line });
        if (node.type === 'ImportDeclaration') {
          if (seen.has(target)) problems.push(`${location}: imports ${specifier} twice`);
          seen.add(target);
        }
      }
      if (node.type === 'ImportExpression' || node.type === 'ExportAllDeclaration') record.namespace = true;
      for (const spec of specifiers) {
        if (spec.type === 'ImportNamespaceSpecifier') {
          record.namespace = true;
          continue;
        }
        const name = spec.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(spec.imported ?? spec.local);
        if (inApp && name.startsWith('_')) problems.push(`${location}: imports private name ${name} from ${specifier}`);
        record.used.add(name);
      }
    }
  }

  for (const file of files) checkFile(file, true);
  for (const dir of extraConsumerDirs) {
    const fullDir = join(root, dir);
    if (!existsSync(fullDir)) continue;
    for (const file of readdirSync(fullDir).filter(f => f.endsWith('.mjs'))) {
      checkFile(join('..', dir, file), false);
    }
  }
  for (const record of records.values()) {
    if (record.namespace) continue;
    for (const [name, location] of record.exports) {
      if (!record.used.has(name)) problems.push(`${location}: exports ${name}, which no module imports`);
    }
  }
  const cycles = importCycles([...edges.keys()], edges);
  problems.push(...cycleProblems(cycles, edges, allowCycles));
  return { count: files.length, problems, cycles };
}

// Run directly, the check on Roamwright's own modules: their index, the five folders and the examples. geometry/ and motion/ stand
// side by side and import one another; no cycle is allowed, and no import from a floor above.
const ENGINE_ENTRIES = ['index.js', 'geometry', 'math', 'motion', 'rendering', 'runtime', 'examples'];
const ENGINE_FLOORS = { math: 0, runtime: 1, geometry: 2, motion: 2, rendering: 3, examples: 4 };
// The folders within them, and which of the others each may take from. In geometry/ the first seven serve all, each those after it; of the
// subjects, what stands on the ground knows the ground, never the other way. In the rest each may take from those before it.
const SERVES_ALL = ['bodies', 'meshes', 'stones', 'builder', 'shapes', 'cloth', 'ground'];
const GEOMETRY_SUBJECTS = {
  animals: [],
  land: [],
  // a windlass and a ram's wheels are a cart's joinery, and a crane lifts sacks
  machines: ['props', 'vehicles'],
  people: ['props'], // they hold and wear things
  plants: [],
  // a cart that stands about loaded is a prop made of a vehicle's kind; a vehicle knows nothing of props
  props: ['vehicles'],
  ships: [],
  vehicles: ['people'],
  rooms: ['land', 'props'],
  towns: ['land', 'people', 'plants', 'props', 'ships'],
  // a building one walks into has a town's walls and windows outside and rooms within
  premises: ['land', 'props', 'rooms', 'towns'],
  maps: ['land', 'towns'],
};
const inGeometry = name => `geometry/${name}`;
const ENGINE_FAMILIES = {
  ...familiesInOrder('geometry', SERVES_ALL),
  ...Object.fromEntries(
    Object.entries(GEOMETRY_SUBJECTS).map(([name, others]) => [inGeometry(name), [...SERVES_ALL, ...others].map(inGeometry)]),
  ),
  ...familiesInOrder('math', ['numbers', 'plane', 'people', 'land', 'light', 'textures']),
  ...familiesInOrder('runtime', [
    'kinds',
    'frames',
    'device',
    'workers',
    'pages',
    'loading',
    'sound',
    'search',
    'wiki',
    'graph',
    'maps',
    'towns',
    'films',
    'visitor',
  ]),
  ...familiesInOrder('motion', [
    'physics',
    'weather',
    'solids',
    'bodies',
    'visitor',
    'machines',
    'vehicles',
    'ships',
    'animals',
    'walking',
    'fights',
    'people',
    'rooms',
    'crowds',
    'troops',
    'herds',
    'towns',
    'acting',
    'films',
  ]),
  ...familiesInOrder('rendering', [
    'gpu',
    'materials',
    'loading',
    'picture',
    'mirrors',
    'batches',
    'shadows',
    'light',
    'sky',
    'water',
    'land',
    'plants',
    'bodies',
    'animals',
    'people',
    'effects',
    'props',
    'ships',
    'rooms',
    'towns',
    'premises',
    'machines',
    'vehicles',
    'measure',
    'maps',
    'marks',
    'camera',
    'films',
    'pages',
    'world',
  ]),
};
const ENGINE_FOLDERED = ['math', 'runtime', 'geometry', 'motion', 'rendering'];

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const { parse } = await import('acorn');
  const { count, problems } = checkImportCycles(fileURLToPath(new URL('../', import.meta.url)), {
    parse,
    entries: ENGINE_ENTRIES,
    floors: ENGINE_FLOORS,
    families: ENGINE_FAMILIES,
    foldered: ENGINE_FOLDERED,
  });
  for (const message of problems) console.error('layers:', message);
  if (problems.length) process.exitCode = 1;
  else console.log(`layers: ${count} modules, no import cycle, none from a floor above and none that only passes others on`);
}
