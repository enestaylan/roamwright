import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compactShaders } from '../scripts/browser-scripts.mjs';

// stand-in minifiers: one that never answers, one that answers only on its second run
const dir = mkdtempSync(join(tmpdir(), 'compact-shaders-'));
const hang = join(dir, 'hang.py');
writeFileSync(hang, 'import time\ntime.sleep(60)\n');
const second = join(dir, 'second.py');
const mark = join(dir, 'ran');
writeFileSync(
  second,
  `import os, sys, json, time\nif not os.path.exists(${JSON.stringify(mark)}):\n    open(${JSON.stringify(mark)}, 'w').close()\n    time.sleep(60)\nprint(json.dumps(json.load(sys.stdin)))\n`,
);

test('compactShaders kills a minifier that never answers, and fails once its tries are spent', () => {
  const start = Date.now();
  assert.throws(() => compactShaders({ 'a.js': 'x' }, { python: 'python3', shaderScript: hang, timeoutMs: 300, tries: 2 }), {
    code: 'ETIMEDOUT',
  });
  assert.ok(Date.now() - start < 10000);
});

test('compactShaders runs the minifier again after a timeout', () => {
  const out = compactShaders({ 'a.js': 'x' }, { python: 'python3', shaderScript: second, timeoutMs: 1500, tries: 2 });
  assert.deepEqual(out, { 'a.js': 'x' });
});
