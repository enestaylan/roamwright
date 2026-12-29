// What a world gets from npm runs by itself: every script in the package's list finds the modules it imports, and the files it opens by their address beside it, in that list.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { files } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const IMPORT =
  /(?:^|\n)\s*(?:import|export)\b[^'";]*?['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]\s*\)|\bnew URL\(\s*['"](\.[^'"]+)['"],\s*import\.meta\.url\)/g;

test('every script of the package has with it the modules it imports and the files it opens', () => {
  const isPacked = name => files.some(entry => name === entry || name.startsWith(`${entry}/`));
  const missing = [];
  for (const name of files.filter(entry => /^scripts\/.*\.m?js$/.test(entry) && statSync(path.join(root, entry)).isFile()))
    for (const [, still, late, opened] of readFileSync(path.join(root, name), 'utf8').matchAll(IMPORT)) {
      const wanted = path.join(path.dirname(name), still ?? late ?? opened);
      if (existsSync(path.join(root, wanted)) && statSync(path.join(root, wanted)).isFile() && !isPacked(wanted))
        missing.push(`${name} takes ${wanted}`);
    }
  assert.deepEqual(missing, []);
});
