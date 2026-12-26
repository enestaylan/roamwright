'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

test('a module that asks for the page as it loads is read in Node, and one that needs a card is stood in for', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'headless-modules-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'package.json'), '{"type":"module"}');
  fs.writeFileSync(path.join(root, 'card.js'), "throw new Error('no card here');\n");
  fs.writeFileSync(
    path.join(root, 'places.js'),
    `import { looks } from './card.js';
document.querySelector('#map').append(new window.Image());
for (const row of document.styleSheets) throw new Error(row);
export const PLACES = { mill: looks, width: +screen.width, ratio: devicePixelRatio };
`,
  );
  // in a process of its own: the stand-ins stay
  const run = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { headlessModules } from ${JSON.stringify(pathToFileURL(path.join(__dirname, 'headless-modules.mjs')).href)};
const importModule = headlessModules({ root: ${JSON.stringify(root)}, stubs: { 'card.js': "export const looks = 'white';" } });
console.log(JSON.stringify((await importModule('places.js')).PLACES));`,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), { mill: 'white', width: 0, ratio: 1 });
});
