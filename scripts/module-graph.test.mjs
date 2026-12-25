import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkedLiteral, walkAstNodes, walkFiles, walkFilesAsync, walkReach } from './module-graph.mjs';

test('walkReach traverses both Map and object adjacency graphs with kind and external filters', () => {
  const mapGraph = new Map([
    [
      'a',
      [
        { path: 'b', kind: 'import-statement' },
        { path: 'lazy', kind: 'dynamic-import' },
        { path: 'ext', kind: 'import-statement', external: true },
      ],
    ],
    ['b', [{ path: 'c', kind: 'import-statement' }]],
    ['c', [{ path: 'a', kind: 'import-statement' }]],
    ['lazy', []],
    ['ext', []],
  ]);
  assert.deepEqual([...walkReach(mapGraph, ['a'], { kinds: ['import-statement'] })], ['a', 'b', 'c']);
  assert.deepEqual([...walkReach(mapGraph, ['a'])].sort(), ['a', 'b', 'c', 'lazy']);
  assert.deepEqual([...walkReach(mapGraph, ['a'], { includeExternal: true })].sort(), ['a', 'b', 'c', 'ext', 'lazy']);

  const objGraph = {
    'app/main.js': { imports: [{ path: 'app/shared.js', kind: 'import-statement' }] },
    'app/shared.js': { imports: [] },
  };
  assert.deepEqual([...walkReach(objGraph, ['app/main.js'], { kinds: ['import-statement'] })], ['app/main.js', 'app/shared.js']);
});

test('walkFiles, walkFilesAsync, and walkAstNodes traverse trees deterministically', async t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-graph-files-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'b/c'), { recursive: true });
  writeFileSync(join(root, 'z.js'), '');
  writeFileSync(join(root, 'b/a.js'), '');
  writeFileSync(join(root, 'b/c/d.js'), '');

  const syncList = walkFiles(root);
  const asyncList = (await walkFilesAsync(root)).sort();
  assert.deepEqual(syncList, asyncList);
  assert.equal(syncList.length, 3);

  const visited = [...walkAstNodes({ type: 'Program', body: [{ type: 'A', child: { type: 'B' } }] })].map(n => n.type);
  assert.deepEqual(visited, ['Program', 'A', 'B']);
});

test('checkedLiteral serializes plain data including -0 and undefined and rejects non-plain values', () => {
  const text = checkedLiteral({ a: -0, b: undefined, c: [1, 'hi', null, true] }, 'test');
  assert.equal(text, '{"a":-0,"b":undefined,"c":[1,"hi",null,true]}');
  assert.throws(() => checkedLiteral(NaN, 'nan'), /NaN/);
  assert.throws(() => checkedLiteral(new Map(), 'map'), /not plain data/);
});
