/**
 * A world's own modules in Node, without a page or a graphics card, for a tool that asks them what they know: which names a scene may
 * use, what a table holds. Nothing is drawn, and nothing of the world is changed.
 *
 *   import { headlessModules } from 'roamwright/tools/headless-modules.mjs';
 *   const importModule = headlessModules({ root: 'src' });
 *   const { PLACES } = await importModule('data/places.js');
 *
 * It is called before any module of the world is imported: some ask for the window as they load.
 * @module
 */
import { realpathSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const PAGE = ['window', 'document', 'localStorage', 'sessionStorage', 'screen'];

// A page that answers whatever is asked of it with more of the same.
const nothing = () =>
  new Proxy(function () {}, {
    get: (_, key) => {
      if (key === Symbol.toPrimitive) return () => 0;
      if (key === Symbol.iterator) return function* () {};
      return key === 'then' || key === '__THREE__' ? undefined : nothing();
    },
    set: () => true,
    apply: nothing,
    construct: nothing,
  });

/** Stands in for what only a browser has. */
function standInForPage() {
  for (const name of PAGE) Object.defineProperty(globalThis, name, { value: nothing(), configurable: true, writable: true });
  globalThis.location ??= new URL('http://localhost/');
  globalThis.addEventListener ??= () => {}; // the window and the global object are one in a browser
  globalThis.requestAnimationFrame ??= draw => setImmediate(draw);
  globalThis.cancelAnimationFrame ??= clearImmediate;
  globalThis.devicePixelRatio ??= 1;
}

/**
 * Readies this process for a world's modules, for good: the stand-ins for the page stay.
 *
 * @param {object} options
 * @param {string} options.root The folder of the world's modules.
 * @param {Record<string, string>} [options.stubs={}] The text of a module by its path under `root`, in the place of one that needs a card
 *   or a page as it loads.
 * @returns {(rel: string) => Promise<object>} Imports a module by its path under `root`.
 */
export function headlessModules({ root, stubs = {} }) {
  const base = pathToFileURL(realpathSync(root)).href + '/';
  standInForPage();
  registerHooks({
    load(url, context, next) {
      const source = url.startsWith(base) ? stubs[url.slice(base.length)] : undefined;
      return source === undefined ? next(url, context) : { format: 'module', shortCircuit: true, source };
    },
  });
  return rel => import(base + rel);
}
