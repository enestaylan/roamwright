/**
 * Checks a world: `npx roamwright check` in its folder. It holds a world to being thin: data, recipes that call the engine's parts, and the
 * few lines that hand the one to the other. Six checks, side by side:
 *
 * - `layers`: no module imports another in a circle and, where the world says its layers, none from a layer above;
 * - `levels`: the world takes from the engine what the engine gives to every world, never the inside of a component (`levels.mjs`);
 * - `code`: no code that any world could use, which belongs in the engine (`world-code.mjs`);
 * - `shape`: no shape, mesh, material, shader or movement made by hand (`world-shape.mjs`);
 * - `page`: no title, map, settings, keys or quality of its own, which every world has from the engine alike (`world-page.mjs`);
 * - `readable`: every module says what it is for, and things are named in words (`readable.mjs`).
 *
 * ```sh
 * npx roamwright check                        # all six
 * npx roamwright check shape --table          # those that are named; how far each folder is a thin world
 * npx roamwright check src/places/mill.js     # every place in a file or folder that one of them tells
 * npx roamwright check --lower                # takes what was mended out of the lists
 * npx roamwright check shape --moved <old> <new>...   # a module was renamed or split: what was kept of it goes along
 * npx roamwright check --start                # a world that was there before the check: what is to mend is kept in lists, which only shrink
 * ```
 *
 * A new world needs no list and no settings: it begins with nothing made by hand. `world-settings.mjs` says what a world may say of itself.
 * @module
 */
import { parse } from 'acorn';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkImportCycles, checkLayers } from './layers.mjs';
import { runLevels } from './levels.mjs';
import { runReadable } from './readable.mjs';
import { runWorldCode } from './world-code.mjs';
import { runWorldPage } from './world-page.mjs';
import { worldSettings } from './world-settings.mjs';
import { runWorldShape } from './world-shape.mjs';

const ENGINE = fileURLToPath(new URL('../', import.meta.url)),
  COMMAND = fileURLToPath(new URL('./roamwright.mjs', import.meta.url)),
  CATALOGUE = ['matter', 'part', 'whole', 'place', 'world', 'page'],
  LEAST_WORD = 4, // shorter words (set, add, of) stand in every name
  MOST_HINTS = 2,
  MAKING = new Set(['make', 'create', 'build', 'draw', 'from', 'with', 'that', 'this', 'into', 'module', 'index', 'main', 'your']); // say nothing of what is made

const wordsOf = text =>
  new Set(
    (
      text
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .match(/[a-z]+/g) ?? []
    )
      .map(word => word.replace(/s$/, ''))
      .filter(word => word.length >= LEAST_WORD && !MAKING.has(word)),
  );

let components = null; // the catalogue's, read when something is told
function readCatalogue() {
  const from = name => join(ENGINE, 'docs/catalogue', `${name}.md`);
  return CATALOGUE.filter(name => existsSync(from(name))).flatMap(name =>
    [...readFileSync(from(name), 'utf8').matchAll(/^## (.+)\n\n`(\w+)` of `([^`]+)`/gm)].map(([, need, shown, path]) => ({
      said: `${need}: \`${shown}\` of roamwright/${path}`,
      words: wordsOf(`${need} ${shown}`),
    })),
  );
}

/**
 * What the engine has that a thing's name sounds like, so that whoever is told of it looks there first.
 *
 * @param {string} name A function's or a module's name.
 * @returns {string[]} At most two lines, the likest first.
 */
export function catalogueHints(name) {
  components ??= readCatalogue();
  const asked = wordsOf(name);
  return components
    .map(({ said, words }) => ({ said, shared: [...asked].filter(word => words.has(word)).length / Math.sqrt(words.size || 1) }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, MOST_HINTS)
    .map(({ said }) => said);
}

function checkOwnLayers({ root, code, layers }, args, out) {
  const { count, problems } = layers.length ? checkLayers(root, { layers, parse }) : checkImportCycles(root, { parse, entries: code });
  for (const problem of problems) out.error(`layers: ${problem}`);
  if (!problems.length)
    out.log(`layers: ${count} modules, ${layers.length ? 'every import points down or sideways' : 'none imports another in a circle'}`);
  return problems.length ? 1 : 0;
}

/**
 * What the checks of code and of shape read of a world, as `runWorldCode` and `runWorldShape` take it.
 *
 * @param {ReturnType<typeof worldSettings>} settings
 * @returns {object}
 */
export const readingOf = ({ root, data, names, source, shapeCalls, split }) => ({
  root,
  parse,
  data,
  names: names(),
  source,
  shapeCalls,
  split,
});

/** The checks by their names, in the order they are told: each takes the world's settings, what it was asked for and where it prints. */
export const CHECKS = Object.freeze({
  layers: checkOwnLayers,
  levels: ({ root, code, lists }, args, out) =>
    runLevels({ root, engine: relative(root, ENGINE), parse, worlds: code, list: lists.levels, args, out }),
  code: (settings, args, out) =>
    runWorldCode({ ...readingOf(settings), entries: settings.generic, counts: settings.lists.code, hintsFor: catalogueHints, args, out }),
  shape: (settings, args, out) =>
    runWorldShape({ ...readingOf(settings), entries: settings.code, counts: settings.lists.shape, hintsFor: catalogueHints, args, out }),
  page: ({ root, code }, args, out) => runWorldPage({ root, entries: code, args, out }),
  readable: ({ root, readable, lists }, args, out) => runReadable({ root, parse, entries: readable, counts: lists.readable, args, out }),
});
const TELLS_FILES = ['code', 'shape', 'page', 'readable']; // the checks that can show every place of a file

/**
 * Runs one check here.
 *
 * @param {string} root The world's folder.
 * @param {keyof typeof CHECKS} name
 * @param {string[]} [args=[]] What it was asked for (the head of this module).
 * @param {{ log: Function, error: Function }} [out=console] Where it prints.
 * @returns {number} 0 where nothing is worse than the world's lists, else 1.
 */
export function runCheck(root, name, args = [], out = console) {
  const settings = worldSettings(root);
  if (args.includes('--start') && settings.lists[name]) mkdirSync(join(root, dirname(settings.lists[name])), { recursive: true });
  return CHECKS[name](settings, args, out);
}

const checkBeside = (root, name, args) =>
  new Promise((done, fail) => {
    const child = spawn(process.execPath, [COMMAND, 'check', name, ...args], { cwd: root });
    let told = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', text => (told += text));
    child.on('error', fail);
    child.on('close', status => done({ name, status, told }));
  });

/**
 * Runs the checks of a world side by side and prints what they say, one after the other.
 *
 * @param {string} root The world's folder.
 * @param {string[]} given Names of checks (all where none is named), files or folders, and what `runCheck` takes.
 * @returns {Promise<number>} 0 where all is well, else 1: a process's exit code.
 */
export async function checkWorld(root, given) {
  const named = given.filter(word => Object.hasOwn(CHECKS, word)),
    args = given.filter(word => !named.includes(word)),
    asksFiles = args.some(word => !word.startsWith('--')) && !args.includes('--moved'),
    names = named.length ? named : args.includes('--table') ? ['shape'] : asksFiles ? TELLS_FILES : Object.keys(CHECKS);
  if (names.length === 1) return runCheck(root, names[0], args);
  const all = await Promise.all(names.map(name => checkBeside(root, name, args))),
    failed = all.filter(({ status }) => status);
  for (const { status, told } of all) (status ? process.stderr : process.stdout).write(told);
  if (failed.length)
    console.error(
      `check: ${failed.map(({ name }) => name).join(', ')}: to be mended. What the engine has: roamwright's docs/catalogue/README.md`,
    );
  return failed.length ? 1 : 0;
}
