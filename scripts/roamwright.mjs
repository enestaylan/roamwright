#!/usr/bin/env node
/**
 * The command `roamwright`. `npx roamwright new my-world` lays a small world in a new folder: a street of ten houses, twenty people, a map,
 * a search, day and night, as data to change. It is the example `examples/small-place/` itself, so it is never older than the engine.
 * @module
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const SOURCE = 'examples/small-place/';
const USE = 'npx roamwright new <folder>';

/** The files a new world begins with, which are those of the example. */
export const WORLD_FILES = Object.freeze(['index.html', 'place.js', 'world.js']);

/**
 * Lays a small world in a folder, which it makes if need be.
 *
 * @param {string} folder
 * @returns {string[]} The names of the files written there: {@link WORLD_FILES} and `package.json`.
 * @throws {Error} In one line, if there is no name or something lies in the folder already.
 */
export function layWorld(folder) {
  if (!folder || folder.startsWith('-')) throw new Error(`roamwright new: name the folder to make: ${USE}`);
  if (existsSync(folder) && readdirSync(folder).length) throw new Error(`roamwright new: ${folder} is not empty: name a new folder`);
  const { version, peerDependencies } = JSON.parse(read('package.json')),
    files = {
      ...Object.fromEntries(WORLD_FILES.map(name => [name, read(SOURCE + name)])),
      'package.json': `${JSON.stringify(
        {
          name: basename(resolve(folder)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'world', // prettier-ignore
          private: true,
          type: 'module',
          scripts: { start: 'python3 node_modules/roamwright/scripts/serve.py 8000' },
          dependencies: { roamwright: `^${version}`, ...peerDependencies },
        },
        null,
        2,
      )}\n`,
    };
  // the example lies inside the package; a world of one's own has the package in its node_modules
  files['index.html'] = files['index.html']
    .replaceAll('../../node_modules/', './node_modules/')
    .replaceAll('../../', './node_modules/roamwright/');
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  return Object.keys(files);
}

function main([command, folder]) {
  if (command !== 'new') throw new Error(`roamwright: there is one command, new: ${USE}`);
  const files = layWorld(folder);
  console.log(`${folder}: ${files.join(', ')}. Change place.js to make it yours.\n\n  cd ${folder}\n  npm install\n  npm start`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
