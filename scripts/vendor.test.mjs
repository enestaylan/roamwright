import assert from 'node:assert/strict';
import { parse } from 'acorn';
import test from 'node:test';
import { engineImports, usedEngineExports } from './vendor.mjs';

test('engineImports keeps each engine subpath once and leaves everything else out', () => {
  const imports = [
    { path: 'roamwright/math/noise.js' },
    { path: 'three' },
    { path: 'roamwright/runtime/pool.js' },
    { path: 'roamwright/math/noise.js' },
    { path: './app/main.js' },
  ];
  assert.deepEqual([...engineImports(imports)].sort(), ['roamwright/math/noise.js', 'roamwright/runtime/pool.js']);
  assert.deepEqual([...engineImports([{ path: 'math/scalar.js' }], 'math/')], ['math/scalar.js'], 'the prefix is the caller`s to say');
});

test('usedEngineExports names the exports a tree-shaken output still imports, and a namespace import keeps the whole subpath', () => {
  const files = [
    {
      path: 'app/main.js',
      text: 'import { a, b as c } from "roamwright/math/noise.js"; import * as pool from "roamwright/runtime/pool.js"; export { a, c, pool };',
    },
  ];
  const outputs = {
    'app/main.js': {
      imports: [
        { path: 'roamwright/math/noise.js', external: true, kind: 'import-statement' },
        { path: 'roamwright/runtime/pool.js', external: true, kind: 'import-statement' },
      ],
    },
  };
  const used = usedEngineExports(files, outputs, { parse });
  assert.deepEqual(
    [...used.get('roamwright/math/noise.js')].sort(),
    ['a', 'b'],
    'by the names the engine exports, whatever they are called here',
  );
  assert.equal(used.get('roamwright/runtime/pool.js'), null, 'a namespace import: every export of the subpath is kept');
});
