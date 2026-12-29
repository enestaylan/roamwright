/**
 * Holds a world to the engine's page: the title, the loading, the buttons, the keys, the map, the search, the settings and the quality are
 * one and the same for every world, and a world gives them words, colours and data. A line that does such a thing by itself is told, with
 * where every world has it from.
 *
 * ```sh
 * npx roamwright check page                   # nothing, or every such line
 * npx roamwright check page src/map.js        # those of one file or folder
 * ```
 *
 * There is no list of what may stay: what the engine's page cannot do yet is added to it, by a parameter, and every world has it.
 * @module
 */
import { readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { walkFiles } from './module-graph.mjs';

/** What a world never does itself, each with where every world has it from. */
export const OWN_WAYS = Object.freeze({
  size: {
    sign: /\bdevicePixelRatio\b|\bsetPixelRatio\b|\bsetSize\(/,
    said: 'the size and the density of the picture (rendering/gpu/viewport.js, runtime/device/quality-levels.js)',
  },
  device: { sign: /\bmatchMedia\b|\buserAgent\b|\bmaxTouchPoints\b/, said: 'which device it is (runtime/device/device.js)' },
  input: {
    sign: /addEventListener\(\s*['"](?:key|touch|pointer|mouse|wheel|click)|\brequest(?:Fullscreen|PointerLock)\b/,
    said: 'keys, touch, mouse and the whole screen (runtime/visitor/world-controls.js, runtime/pages/key-table.js, pressButtons of runtime/pages/page-buttons.js)',
  },
  store: {
    sign: /\blocalStorage\b|\bsessionStorage\b/,
    said: 'what a visitor chose or a page keeps, in the browser (runtime/device/quality-store.js, runtime/pages/tab-note.js)',
  },
  frames: { sign: /\brequestAnimationFrame\b/, said: 'the pace of the frames (runtime/frames/world-loop.js, frame-yield.js)' },
  parts: {
    sign: /\bdocument\.createElement\b|\binnerHTML\b/,
    said: 'buttons, words and panels over the picture (runtime/pages/; paintedTexture of rendering/gpu/textures.js for what is painted in the world)',
  },
});

/**
 * The places where a module does for itself what the engine does for every world.
 *
 * @param {string} text The module's source.
 * @returns {Array<{ line: number, way: keyof typeof OWN_WAYS }>} The line's number from 1, and what is done there.
 */
export function ownWaysOf(text) {
  return text.split('\n').flatMap((row, i) => {
    const code = row.replace(/^\s*(?:\/\/|\/?\*).*$/, '').replace(/\s\/\/ .*$/, '');
    return Object.entries(OWN_WAYS)
      .filter(([, { sign }]) => sign.test(code))
      .map(([way]) => ({ line: i + 1, way }));
  });
}

/**
 * Runs the check over a world.
 *
 * @param {object} options
 * @param {string} options.root The world's folder.
 * @param {string[]} options.entries Its folders and modules of code, from the root.
 * @param {string[]} [options.args=[]] Files or folders, to look at these alone.
 * @param {{ log: Function, error: Function }} [options.out=console] Where it prints.
 * @returns {number} 0 where the world does none of it, else 1.
 */
export function runWorldPage({ root, entries, args = [], out = console }) {
  const shown = args.filter(arg => !arg.startsWith('--')).map(path => resolve(root, path)),
    modules = [
      ...new Set(
        entries
          .map(entry => join(resolve(root), entry))
          .flatMap(entry => (statSync(entry).isDirectory() ? walkFiles(entry).filter(file => file.endsWith('.js')) : [entry])),
      ),
    ].filter(file => !shown.length || shown.some(path => file === path || file.startsWith(path + sep)));
  let found = 0;
  for (const file of modules)
    for (const { line, way } of ownWaysOf(readFileSync(file, 'utf8'))) {
      found++;
      out.error(`page: ${relative(resolve(root), file)}:${line}: ${OWN_WAYS[way].said}: every world has this from the engine`);
    }
  if (found) out.error('page: what the engine’s page cannot do yet is added there, by a parameter, and every world has it');
  else out.log(`page: ${modules.length} modules, and nothing of a page of their own`);
  return found ? 1 : 0;
}
