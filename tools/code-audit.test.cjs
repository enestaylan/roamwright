'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const FILES = {
  'src/mill.js': "import { sail } from './sail.js';\nexport function mill() {\n  return sail;\n}\nexport const forgotten = 1;\n",
  'src/sail.js': 'export const sail = 1;\n',
  'src/left.js': 'export const left = 1;\n',
  'src/shed/roof.js': `export const roofs = {\n  thatched() {\n${'    0;\n'.repeat(20)}  },\n};\n`,
  'app/built.js': "import './left.js';\nforgotten;\n", // what a build wrote
  'node_modules/other/left.js': "import '/left.js';\n",
  'index.html': "<script type=\"module\">import { mill } from './src/mill.js'; import('./src/shed/roof.js').then(m => m.roofs)</script>\n",
  'test/mill.test.js': "import { mill } from '../src/mill.js';\n",
};

test('it finds what nobody uses, what grew long and what no test names', t => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'code-audit-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), text);
  }
  const audit = (...words) =>
    spawnSync(process.execPath, [path.join(__dirname, 'code-audit.mjs'), ...words], { cwd: fs.realpathSync(repo), encoding: 'utf8' });
  assert.deepEqual(audit('dead', '.', 'src').stdout.trim().split('\n'), [
    'modules nobody references: 1',
    '  src/left.js',
    'exports named nowhere else: 1',
    '  src/mill.js: forgotten',
  ]);
  // what the build wrote counts once it is no longer left out
  assert.match(audit('dead', '.', 'src', '--not=docs').stdout, /nobody references: 0\nexports named nowhere else: 0\n/);
  assert.equal(audit('long', 'src', '--min=20').stdout, '22 src/shed/roof.js:2 thatched\n');
  assert.equal(audit('long', 'src').stdout, '');
  assert.deepEqual(audit('untested', '.', 'src').stdout.trim().split('\n'), [
    'src: left.js (2 lines), sail.js (2 lines), shed/roof.js (25 lines)',
    'modules no test names: 3 of 4',
  ]);
  assert.equal(audit('dead', '.').status, 2);
});
