/** A tool of one version is started from what npx kept, and only the version that was asked for. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { keptTool } from '../scripts/tool-once.mjs';

test('the copy npx kept is found by name and version, and nothing else is', t => {
  const kept = mkdtempSync(join(tmpdir(), 'tool-once-'));
  t.after(() => rmSync(kept, { recursive: true, force: true }));
  for (const [folder, name, version, bin] of [
    ['a', 'tidy', '1.0.0', './tidy.js'],
    ['b', 'tidy', '2.0.0', { tidy: './bin/tidy.js' }],
  ]) {
    mkdirSync(join(kept, folder, 'node_modules', name), { recursive: true });
    writeFileSync(join(kept, folder, 'node_modules', name, 'package.json'), JSON.stringify({ version, bin }));
  }
  assert.equal(keptTool('tidy@1.0.0', kept), join(kept, 'a/node_modules/tidy/tidy.js'));
  assert.equal(keptTool('tidy@2.0.0', kept), join(kept, 'b/node_modules/tidy/bin/tidy.js'));
  assert.equal(keptTool('tidy@3.0.0', kept), null);
  assert.equal(keptTool('tidy@1.0.0', join(kept, 'none')), null);
});
