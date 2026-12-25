/**
 * Bundles the page of a world that is put together from parts, in the world's folder: `build.py` calls it and gives the options on stdin.
 * What makes the page small (esbuild, Rollup, Terser) and Three.js are those the world has installed.
 *
 * Under `build` in its `roamwright.yaml` a world may name two scripts of its own:
 *
 * - `ahead`: run first and in this very process, for what the data's modules take ready made (texts laid out, garments hung);
 * - `revisions`: prints as JSON what the ground kept in a browser is made from (`bake-revisions.mjs`), so that a page knows when it is old.
 * @module
 */
import { parse } from 'acorn';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compactShaders } from './browser-scripts.mjs';
import { bundleApp } from './bundle.mjs';
import { worldSettings } from './world-settings.mjs';

const { resolve: resolveModule } = createRequire(join(process.cwd(), 'package.json')),
  // a package made for `require` holds what it gives by default one step further in
  take = async name => {
    const given = await import(pathToFileURL(resolveModule(name)).href);
    return given.default?.default ?? given.default ?? given;
  },
  own = name => fileURLToPath(new URL(name, import.meta.url));

const buildOptions = JSON.parse(readFileSync(0, 'utf8')),
  { ahead, revisions } = worldSettings(process.cwd()).build;
const [esbuild, { rollup }, terser, { REVISION }] = await Promise.all(['esbuild', 'rollup', '@rollup/plugin-terser', 'three'].map(take));
if (ahead) await import(pathToFileURL(resolve(ahead)).href);

await bundleApp({
  esbuild,
  rollup,
  terser,
  parse,
  revision: REVISION,
  resolveModule,
  compactShaders,
  // the engine's stage is made anew when the compactor changes, too
  cacheSources: [own('./bundle-world.mjs'), own('./browser-scripts.mjs')],
  buildOptions,
  revisionsScript: revisions,
});
