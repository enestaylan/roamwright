#!/usr/bin/env node
/**
 * The command `roamwright`: all a world needs from its first day to its publish, in the world's folder.
 *
 * - `npx roamwright new my-world` lays a small world in a new folder: a street of ten houses, twenty people, a map, a search, day and night, as
 *   data to change, and the rules for whoever works on it. It is the example `examples/small-place/` itself, so it is never older than the engine.
 * - `npx roamwright serve [port] [folder]` serves it.
 * - `npx roamwright check` holds it to being a thin world (`check-world.mjs`).
 * - `npx roamwright build` makes the page to publish (`build-world.mjs`).
 * - `npx roamwright tool [name] [words ...]` runs a ready tool on the served page: a still, a sweep of hours, what a frame costs. Without a name it
 *   lists them all (`tools/tool-table.cjs`).
 * @module
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const SOURCE = 'examples/small-place/',
  PORT = '8000',
  USE = 'npx roamwright new <folder>',
  RULES = 'scripts/world-rules.md'; // what is laid as AGENTS.md

/** The files a new world begins with, which are those of the example. */
export const WORLD_FILES = Object.freeze(['index.html', 'place.js', 'world.js']);

/**
 * Lays a small world in a folder, which it makes if need be.
 *
 * @param {string} folder
 * @returns {string[]} The names of the files written there: {@link WORLD_FILES}, `package.json` with the commands, `AGENTS.md` with the
 *   rules for whoever works on the world, `CLAUDE.md` that leads there, and `.gitignore`.
 * @throws {Error} In one line, if there is no name or something lies in the folder already.
 */
export function layWorld(folder) {
  if (!folder || folder.startsWith('-')) throw new Error(`roamwright new: name the folder to make: ${USE}`);
  if (existsSync(folder) && readdirSync(folder).length) throw new Error(`roamwright new: ${folder} is not empty: name a new folder`);
  const { version, peerDependencies, devDependencies } = JSON.parse(read('package.json')),
    files = {
      ...Object.fromEntries(WORLD_FILES.map(name => [name, read(SOURCE + name)])),
      'package.json': `${JSON.stringify(
        {
          name: basename(resolve(folder)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'world', // prettier-ignore
          private: true,
          type: 'module',
          scripts: { start: 'roamwright serve', check: 'roamwright check', build: 'roamwright build' },
          dependencies: { roamwright: `^${version}`, ...peerDependencies },
          devDependencies: { esbuild: devDependencies.esbuild }, // what `build` makes the page with
        },
        null,
        2,
      )}\n`,
      'AGENTS.md': read(RULES),
      'CLAUDE.md': 'Read and follow [AGENTS.md](AGENTS.md) in full before starting work.\n',
      '.gitignore': 'node_modules/\nsite/\n',
    };
  // the example lies inside the package; a world of one's own has the package in its node_modules
  files['index.html'] = files['index.html']
    .replaceAll('../../node_modules/', './node_modules/')
    .replaceAll('../../', './node_modules/roamwright/');
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  return Object.keys(files);
}

// the last port that is named counts, so that `npm start -- 9050` names another than the script's
async function serve(given) {
  const folder = given.find(word => !/^\d+$/.test(word)) ?? '.',
    port = given.findLast(word => /^\d+$/.test(word)) ?? PORT;
  if (!existsSync(folder)) throw new Error(`roamwright serve: there is no folder ${folder}`);
  const server = spawn('python3', [fileURLToPath(new URL('./serve.py', import.meta.url)), port], { cwd: folder, stdio: 'inherit' });
  // whoever stops this command stops the server too, or its port would stay taken
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => server.kill(signal));
  const [status] = await once(server, 'exit').catch(error => {
    throw new Error(`roamwright serve: it needs Python 3 (${error.message})`);
  });
  return status ?? 0;
}

// `runTool` ends the process by itself, with the tool's own status
async function tool(given) {
  const { worldSettings } = await import('./world-settings.mjs'),
    require = createRequire(import.meta.url),
    { tools } = worldSettings(process.cwd());
  await require('../tools/run-tool.cjs').runTool(tools ? require(resolve(tools)) : {}, given);
  return process.exitCode;
}

const COMMANDS = {
  new([folder]) {
    const files = layWorld(folder);
    console.log(
      `${folder}: ${files.join(', ')}. Change place.js to make it yours.\n\n  cd ${folder}\n  npm install\n  npm start              look at it\n` +
        '  npx roamwright check   before every commit\n  npx roamwright build   the page to publish',
    );
    return 0;
  },
  serve,
  check: async given => (await import('./check-world.mjs')).checkWorld(process.cwd(), given),
  build: async given => (await import('./build-world.mjs')).buildWorld(process.cwd(), given),
  tool,
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...given] = process.argv.slice(2);
  try {
    if (!Object.hasOwn(COMMANDS, command ?? ''))
      throw new Error(`roamwright: the commands are ${Object.keys(COMMANDS).join(', ')}: ${USE}`);
    process.exitCode = await COMMANDS[command](given);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
