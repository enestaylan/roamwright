import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { changedFiles, pageReach, pagesToRun } from './browser-reach.mjs';

function tree(files) {
  const root = mkdtempSync(join(tmpdir(), 'rw-reach-'));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}

test('a page reaches its module scripts, their imports, the roamwright prefix, dynamic imports and workers', t => {
  const root = tree({
    'examples/a.html': '<script type="module" src="./a.js"></script>',
    'examples/a.js': "import { b } from 'roamwright/geometry/b.js';\nconst w = new URL('../rendering/w.js', import.meta.url);",
    'geometry/b.js': "export const b = () => import('./c.js');\nimport * as THREE from 'three';",
    'geometry/c.js': '',
    'rendering/w.js': '',
    'geometry/unused.js': '',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual([...pageReach(root, 'examples/a.html')].sort(), [
    'examples/a.html',
    'examples/a.js',
    'geometry/b.js',
    'geometry/c.js',
    'rendering/w.js',
  ]);
});

test('only the pages that reach a changed file run; harness and unreached runtime changes run all; others run none', t => {
  const root = tree({
    'test/x.html': '<script type="module">import { run } from \'./x.js\';</script>',
    'test/x.js': "import '../rendering/x.js';",
    'rendering/x.js': '',
    'test/y.html': '<script type="module">import \'../rendering/y.js\';</script>',
    'rendering/y.js': '',
    'rendering/lonely.js': '',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pages = ['test/x.html', 'test/y.html'];
  assert.deepEqual(pagesToRun(root, pages, ['rendering/x.js']).pages, ['test/x.html']);
  assert.deepEqual(pagesToRun(root, pages, ['rendering/x.js', 'rendering/y.js']).pages, pages);
  assert.deepEqual(pagesToRun(root, pages, ['test/browser.mjs']).pages, pages);
  assert.deepEqual(pagesToRun(root, pages, ['rendering/lonely.js']).pages, pages);
  assert.deepEqual(pagesToRun(root, pages, ['tools/probe.cjs', 'test/x.test.js', 'README.md']).pages, []);
  assert.deepEqual(pagesToRun(root, pages, null).pages, pages);
});

test('the changed files come from BROWSER_TEST_CHANGED before any git read, and none named runs every page', () => {
  // a root with no repository: reading git there would throw, so a pass shows the list was taken as given
  const root = tree({ 'a.js': '' });
  try {
    assert.deepEqual(changedFiles(root, { BROWSER_TEST_CHANGED: ' tools/a.cjs  docs/b.md\n', BROWSER_TEST_SINCE: 'main' }), [
      'tools/a.cjs',
      'docs/b.md',
    ]);
    assert.deepEqual(changedFiles(root, { BROWSER_TEST_CHANGED: '' }), []);
    assert.equal(changedFiles(root, {}), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a world reaches its title and the place data read when its pages are staged', t => {
  const root = tree({
    'examples/town/index.html': '<script type="module" data-title="./title.js"></script><script src="./world.js"></script>',
    'examples/town/world.js': '',
    'examples/town/title.js': '',
    'examples/town/pages.js': "import { places } from './places.js';",
    'examples/town/places.js': '',
    'examples/other/index.html': '',
    'examples/other/pages.js': '',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pages = ['examples/town/index.html', 'examples/other/index.html'];
  for (const part of ['pages', 'places', 'title']) {
    assert.deepEqual(pagesToRun(root, pages, ['examples/town/' + part + '.js']).pages, [pages[0]]);
  }
  assert.deepEqual(pagesToRun(root, pages, ['examples/other/pages.js']).pages, pages);
  for (const helper of ['kept-quality', 'page-edges']) {
    assert.deepEqual(pagesToRun(root, pages, ['test/' + helper + '.mjs']).pages, pages);
  }
});
