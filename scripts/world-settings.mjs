/**
 * What the tools need to know of a world: where its code and its data are, and what its names are. It is found by looking, so a new world
 * writes nothing; what a grown one wants otherwise stands in a `roamwright.yaml` at its root. All of it may be left out:
 *
 * ```yaml
 * code: # the folders and modules the world is made of (src/, or every module at the root and in its folders)
 *   - src
 * data: # those that hold only values (src/data or data/, else every module that makes nothing)
 *   - src/data
 * layers: # the folders of src/, the lowest first: a module imports from its own and those before it
 *   - data
 *   - places
 *   - app
 * names: # names of this world that no `name` or `title` of its data holds
 *   - avalon
 * source: '\bchapter \d' # how a comment says which passage, plan or map a thing was made after
 * generic: # where code any world could use is looked for (code)
 * readable: # where names and comments are looked at (code)
 * shapeCalls: # functions that lay one bare shape
 * split: # folders whose own folders get a row each in the table of the shape
 * lists: # where what is still to mend is kept, by the check (checks/<check>.yaml)
 *   code: scripts/code-counts.yaml
 * tools: tools/tool.cjs # the driver and the values of its own that the ready tools take (`npx roamwright tool`, run-tool.cjs)
 * build:
 *   site: site # the folder that `roamwright build` fills
 *   opening: opening.html # the markup that says a page opens, or false for none
 *   ahead: scripts/ahead.mjs # of a page put together from parts (bundle-world.mjs): what runs before it is bundled
 *   revisions: scripts/revisions.mjs # and what prints the marks of the ground a browser keeps
 * ```
 * @module
 */
import { parse } from 'acorn';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve, sep } from 'node:path';
import { walkFiles } from './module-graph.mjs';
import { properNames } from './world-code.mjs';

const { parseYaml } = createRequire(import.meta.url)('../tools/yaml.cjs');

/** The file at a world's root that says what is otherwise than found. */
export const SETTINGS_FILE = 'roamwright.yaml';
const KNOWN = ['code', 'data', 'layers', 'names', 'source', 'generic', 'readable', 'shapeCalls', 'split', 'lists', 'tools', 'build'];
const BESIDE = new Set(['node_modules', 'scripts', 'tools', 'test', 'tests', 'docs', 'checks']); // folders that are no part of a world
const MAKES = /^(?:Function|Class)Declaration$|^(?:Function|ArrowFunction)Expression$/;

const slashes = path => path.split(sep).join('/');
const isModule = name => name.endsWith('.js') && !/\.(?:test|config)\.js$/.test(name);
const listOf = value => (Array.isArray(value) ? value : value === undefined || typeof value === 'object' ? [] : [value]);

// The modules at the root and the folders that hold some.
function codeAt(root, site) {
  if (existsSync(join(root, 'src'))) return ['src'];
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => {
      const { name } = entry;
      if (!entry.isDirectory()) return isModule(name);
      if (name.startsWith('.') || BESIDE.has(name) || name === site || existsSync(join(root, name, 'package.json'))) return false;
      return walkFiles(join(root, name)).some(isModule);
    })
    .map(({ name }) => name)
    .sort();
}

// Whether a module holds values alone: it takes nothing from a package, and nothing it says at its outermost makes anything.
function holdsValues(file) {
  const { body } = parse(readFileSync(file, 'utf8'), { sourceType: 'module', ecmaVersion: 'latest' });
  return body.every(statement => {
    if (statement.type === 'ImportDeclaration') return statement.source.value.startsWith('.');
    const said = statement.declaration ?? statement;
    if (said.type !== 'VariableDeclaration') return statement.type.startsWith('Export') && !MAKES.test(said.type);
    return said.declarations.every(({ init }) => !MAKES.test(init?.type));
  });
}

function dataAt(root, code) {
  const folder = ['src/data', 'data'].find(path => existsSync(join(root, path)));
  if (folder) return [folder];
  return code
    .flatMap(entry => (statSync(join(root, entry)).isDirectory() ? walkFiles(join(root, entry)) : [join(root, entry)]))
    .filter(file => isModule(file) && holdsValues(file))
    .map(file => slashes(relative(root, file)));
}

/**
 * Reads what a world says of itself and finds the rest.
 *
 * @param {string} root The world's folder.
 * @returns {{ root: string, code: string[], data: string[], layers: string[], names: () => Set<string>, source: ?RegExp, generic: string[], readable: string[],
 *   shapeCalls: string[], split: string[], lists: Record<string, string>, tools: ?string, build: { site: string, opening?: string | false, ahead?: string, revisions?: string } }} The fields of the file
 *   above; `names` gathers those of the data too, when it is called.
 * @throws {Error} For a field there is not, with those there are.
 */
export function worldSettings(root) {
  const file = join(root, SETTINGS_FILE),
    said = existsSync(file) ? parseYaml(readFileSync(file, 'utf8')) : {},
    strange = Object.keys(said).filter(field => !KNOWN.includes(field));
  if (strange.length) throw new Error(`${SETTINGS_FILE}: there is no ${strange.join(', ')}; there is ${KNOWN.join(', ')}`);
  const build = { site: 'site', ...said.build },
    code = said.code ? listOf(said.code) : codeAt(root, build.site),
    data = said.data ? listOf(said.data) : dataAt(root, code);
  return {
    root: resolve(root),
    code,
    data,
    layers: listOf(said.layers),
    names: () =>
      properNames(
        data.map(path => join(root, path)),
        { more: listOf(said.names) },
      ),
    source: said.source ? new RegExp(said.source, 'i') : null,
    generic: said.generic ? listOf(said.generic) : code,
    readable: said.readable ? listOf(said.readable) : code,
    shapeCalls: listOf(said.shapeCalls),
    split: listOf(said.split),
    lists: { ...Object.fromEntries(['levels', 'code', 'shape', 'readable'].map(check => [check, `checks/${check}.yaml`])), ...said.lists },
    tools: said.tools ?? null,
    build,
  };
}
