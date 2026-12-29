/**
 * Reads what a world tells of itself without making it: its `world.js` runs as it is, and in the place of `createWorld` stands one that writes the
 * options down and ends there. `readWorldPlaces` (`scripts/place-pages.mjs`) runs it in a Node of its own.
 *
 *   node scripts/record-world.mjs <world.js>      # one line of JSON: `name`, `places`, `roads`, `names` and `search`, as `addressedPlaces` reads them
 * @module
 */
import { registerHooks } from 'node:module';
import { writeSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fakePage } from '../tools/fake-page.mjs';

const GIVES_WORLDS = /(?:\/index\.js|\/rendering\/world\/world\.js)$/,
  RECORDER = '?recorded';

registerHooks({
  resolve(name, context, next) {
    const found = next(name, context);
    if (!/^roamwright(?:$|\/rendering\/world\/world\.js$)/.test(name) || !GIVES_WORLDS.test(found.url)) return found;
    return { ...found, url: found.url + RECORDER };
  },
  load(url, context, next) {
    if (!url.endsWith(RECORDER)) return next(url, context);
    const real = JSON.stringify(url.slice(0, -RECORDER.length));
    return {
      format: 'module',
      source: `export * from ${real};\nexport const createWorld = options => globalThis.recordWorld(options);`,
      shortCircuit: true,
    };
  },
});

Object.assign(globalThis, { ...fakePage(), window: globalThis });
const tell = ({ name = '', places = [], roads, names, search }) => {
  const plain = value => (typeof value === 'function' ? undefined : value);
  const line = JSON.stringify({ name, places, roads: plain(roads), names: plain(names), search: plain(search) });
  for (let at = 0, bytes = Buffer.from(line + '\n'); at < bytes.length; ) at += writeSync(1, bytes, at);
  process.exit(0);
};
globalThis.recordWorld = tell;
await import(pathToFileURL(process.argv[2]).href);
tell({}); // a page made without `createWorld` names no places
