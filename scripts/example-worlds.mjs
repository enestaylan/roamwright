/**
 * Holds the example worlds to what every world is held to: they bring places, numbers and words, and the engine brings the rest. Each folder of
 * `examples/` that is a world (it has a `place.js` or an `index.html`) is judged by three checks:
 *
 * - `code` and `shape` of `check-world.mjs`: nothing any other world could use, and nothing made by hand. What stood there before is kept as
 *   a count in `scripts/example-lists/`, and a count may only fall;
 * - `page`: no page, device or quality of its own ({@link OWN_WAYS}). There is no list for it: every world has these from the engine, alike.
 *
 * `make lint` runs it. Its arguments: none checks; `--lower` takes into the lists what has fallen; the name of a world shows only that one.
 * @module
 */
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKS } from './check-world.mjs';
import { worldSettings } from './world-settings.mjs';

const ENGINE = fileURLToPath(new URL('../', import.meta.url)),
  EXAMPLES = join(ENGINE, 'examples'),
  LISTS = 'scripts/example-lists', // from the engine's root
  THIN = ['code', 'shape'], // the checks of check-world.mjs that an example world is held to
  TRIAL = 'try-'; // a folder of this name is a page for looking at one part, and no world

/** What an example world never does itself, each with where every world has it from. */
export const OWN_WAYS = Object.freeze({
  'the size and the density of the picture': /\bdevicePixelRatio\b|\bsetPixelRatio\b|\bsetSize\(/,
  'which device it is': /\bmatchMedia\b|\buserAgent\b|\bmaxTouchPoints\b/,
  'keys, touch and mouse': /addEventListener\(\s*['"](?:key|touch|pointer|mouse|wheel|click)/,
  'what a visitor chose, kept in the browser': /\blocalStorage\b|\bsessionStorage\b/,
  'the pace of the frames': /\brequestAnimationFrame\b/,
  'buttons, words and panels over the picture': /\bdocument\.createElement\b|\binnerHTML\b/,
});

/**
 * The places where a module does for itself what the engine does for every world.
 *
 * @param {string} text The module's source.
 * @returns {Array<{ line: number, way: string }>} The line's number from 1, and what is done there.
 */
export function ownWaysOf(text) {
  return text.split('\n').flatMap((row, i) => {
    const code = row.replace(/^\s*(?:\/\/|\/?\*).*$/, '');
    return Object.entries(OWN_WAYS)
      .filter(([, sign]) => sign.test(code))
      .map(([way]) => ({ line: i + 1, way }));
  });
}

/**
 * The folders of the example worlds.
 *
 * @param {string} [examples] The folder they stand in.
 * @returns {string[]} Their names.
 */
export function exampleWorlds(examples = EXAMPLES) {
  return readdirSync(examples, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith(TRIAL))
    .map(({ name }) => name)
    .filter(name => ['place.js', 'index.html'].some(file => existsSync(join(examples, name, file))));
}

function checkPage(name) {
  const folder = join(EXAMPLES, name),
    found = readdirSync(folder, { recursive: true })
      .filter(file => file.endsWith('.js'))
      .flatMap(file => ownWaysOf(readFileSync(join(folder, file), 'utf8')).map(place => ({ file, ...place })));
  for (const { file, line, way } of found)
    console.error(
      `example worlds: examples/${name}/${file}:${line}: ${way}: every world has this from the engine; ask it for what is missing`,
    );
  return found.length ? 1 : 0;
}

/**
 * Checks one example world, and prints only what is wrong with it.
 *
 * @param {string} name Its folder's name.
 * @param {string[]} [args=[]] `--lower`, or `--start` for a world that has no lists yet.
 * @returns {number} 0 where nothing is worse than kept, else 1.
 */
export function checkExampleWorld(name, args = []) {
  const settings = worldSettings(join(EXAMPLES, name)),
    lists = Object.fromEntries(THIN.map(check => [check, `../../${LISTS}/${name}-${check}.yaml`])),
    out = { log: () => {}, error: text => console.error(`examples/${name}: ${text}`) };
  mkdirSync(join(ENGINE, LISTS), { recursive: true });
  return THIN.map(check => CHECKS[check]({ ...settings, lists }, args, out)).reduce(
    (worst, status) => Math.max(worst, status),
    checkPage(name),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const given = process.argv.slice(2),
    asked = given.filter(word => !word.startsWith('--')),
    args = given.filter(word => word.startsWith('--')),
    worlds = exampleWorlds().filter(name => !asked.length || asked.includes(name)),
    failed = worlds.filter(name => checkExampleWorld(name, args));
  if (failed.length) process.exit(1);
  console.log(
    `example worlds: ${worlds.length} worlds, nothing in them that the engine gives or that another world could use beyond what is kept`,
  );
}
