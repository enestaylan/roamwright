import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compactShaders } from '../scripts/browser-scripts.mjs';

// The engine as a game's build ships it, its marked shader text compacted: a module that looks for a line of its own source as it
// loads finds it here and not there, and then the whole page does not start.
const ROOT = fileURLToPath(new URL('../', import.meta.url)),
  PARTS = ['geometry', 'math', 'motion', 'rendering', 'runtime'];

const failure = async file => {
  try {
    await import(pathToFileURL(file));
    return '';
  } catch (error) {
    return error.message;
  }
};

test('every module that loads from its source loads as a build ships it', async t => {
  const built = realpathSync(mkdtempSync(join(tmpdir(), 'built-modules-')));
  t.after(() => rmSync(built, { recursive: true }));
  for (const part of PARTS) cpSync(join(ROOT, part), join(built, part), { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(built, 'package.json'));
  symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(built, 'node_modules'));
  const files = PARTS.flatMap(part => readdirSync(join(ROOT, part), { recursive: true }).map(name => join(part, name))),
    marked = files.filter(name => name.endsWith('.js') && readFileSync(join(ROOT, name), 'utf8').includes('glsl */')),
    // a mark before its text goes into it, as in the build (scripts/vendor.mjs)
    shaderText = name => readFileSync(join(ROOT, name), 'utf8').replaceAll(/\/\* glsl \*\/\s*`/g, '`/* glsl */'),
    compacted = compactShaders(Object.fromEntries(marked.map(name => [name, shaderText(name)])));
  assert.ok(marked.length > 50, `${marked.length} modules hold a shader`);
  for (const name of marked) writeFileSync(join(built, name), compacted[name]);
  const broken = [];
  for (const name of marked) {
    const told = await failure(join(built, name));
    if (told && !(await failure(join(ROOT, name)))) broken.push(`${name}: ${told}`);
  }
  assert.deepEqual(broken, []);
});
