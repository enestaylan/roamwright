import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compactShaders } from '../scripts/browser-scripts.mjs';

// stand-in minifiers: one that never answers (it sleeps a minute), one that answers only on its second run
const MINIFIER_SLEEP_S = 60;
const dir = mkdtempSync(join(tmpdir(), 'compact-shaders-'));
const hang = join(dir, 'hang.py');
writeFileSync(hang, `import time\ntime.sleep(${MINIFIER_SLEEP_S})\n`);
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
  // The minifier would sit a minute: ending in well under that proves each try was killed at its timeout rather than waited
  // out, on a quiet Mac or one busy with other work (which only lengthens the two process starts).
  assert.ok(Date.now() - start < (MINIFIER_SLEEP_S * 1000) / 2, `the killed minifier held the build ${(Date.now() - start) / 1000} s`);
});

// The second run answers as soon as Python has started: the timeout is generous beside a start on a loaded Mac, so only a
// minifier that never answers (the first run) runs into it.
const SECOND_RUN_TIMEOUT_MS = 5000;

test('compactShaders runs the minifier again after a timeout', () => {
  const out = compactShaders({ 'a.js': 'x' }, { python: 'python3', shaderScript: second, timeoutMs: SECOND_RUN_TIMEOUT_MS, tries: 2 });
  assert.deepEqual(out, { 'a.js': 'x' });
});
