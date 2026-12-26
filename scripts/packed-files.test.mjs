// What a world gets from npm runs by itself: every script in the package's list finds the modules it imports in that list.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { files } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const IMPORT = /(?:^|\n)\s*(?:import|export)\b[^'";]*?['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g;

test('every script of the package has with it the modules it imports', () => {
  const isPacked = name => files.some(entry => name === entry || name.startsWith(`${entry}/`));
  const missing = [];
  for (const name of files.filter(entry => /^scripts\/.*\.m?js$/.test(entry) && statSync(path.join(root, entry)).isFile()))
    for (const [, still, late] of readFileSync(path.join(root, name), 'utf8').matchAll(IMPORT)) {
      const wanted = path.join(path.dirname(name), still ?? late);
      if (existsSync(path.join(root, wanted)) && !isPacked(wanted)) missing.push(`${name} imports ${wanted}`);
    }
  assert.deepEqual(missing, []);
});
