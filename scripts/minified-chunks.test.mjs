import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { minifiedChunks, numbered } from './minified-chunks.mjs';

test('the names of the files a chunk imports do not make another text of it, and come back as they were', () => {
  const code = (a, b, engine) =>
    `import { x } from "./part-!~{${a}}~.js"; import { y } from "./part-!~{${b}}~.js"; import "../esm/optional-${engine}.js"; x(y, "./part-!~{${a}}~.js");`;
  const one = numbered(code('00a', '00b', '1234abcd')),
    other = numbered(code('0f1', '002', 'ffff0000'));
  assert.equal(one.text, other.text);
  assert.equal(one.text.length, code('00a', '00b', '1234abcd').length);
  assert.equal(one.restore(one.text), code('00a', '00b', '1234abcd'));
  assert.equal(other.restore(other.text), code('0f1', '002', 'ffff0000'));
  assert.notEqual(numbered(code('00a', '00a', '1234abcd')).text, one.text, 'one file imported twice is another text');
});

test('a chunk is minified once for its text, its options and its checks', async t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-chunks-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // the world that builds has them installed, not the engine
  const resolve = name => join(root, name, 'index.js');
  for (const name of ['terser', '@rollup/plugin-terser']) {
    mkdirSync(join(root, name), { recursive: true });
    writeFileSync(join(root, name, 'package.json'), JSON.stringify({ name, version: '1.0.0' }));
  }
  let runs = 0;
  const terser = () => ({ renderChunk: async code => (runs++, code.replaceAll(' ', '')) });
  const parsed = { parse: () => ({ type: 'Program', body: [] }) };
  const chunk = (code, options = { ecma: 2022, maxWorkers: 2 }, cache = root, resolver = resolve) =>
    minifiedChunks(terser, options, resolver, cache).renderChunk.call(parsed, code, { fileName: 'a.js' }, {});
  const code = hash => `f( "./part-!~{${hash}}~.js" )`;
  assert.equal((await chunk(code('001'))).code, 'f("./part-!~{001}~.js")');
  assert.equal((await chunk(code('00f'))).code, 'f("./part-!~{00f}~.js")', 'taken, with its own names');
  assert.equal(runs, 1);
  await chunk(code('001'), { ecma: 2022, maxWorkers: 8 });
  assert.equal(runs, 1, 'how many work at it changes nothing');
  await chunk('g( 1 )');
  await chunk(code('001'), { ecma: 2020 });
  assert.equal(runs, 3);
  await chunk(code('001'), undefined, null, null);
  assert.equal(runs, 4, 'with no cache it is always minified, and no version is asked for');
  const shadowed = {
    parse: () => ({
      type: 'Program',
      body: [
        {
          type: 'FunctionDeclaration',
          id: { type: 'Identifier', name: 'f' },
          params: [{ type: 'AssignmentPattern', left: { type: 'Identifier', name: 'a' }, right: { type: 'Identifier', name: 'b' } }],
          body: {
            type: 'BlockStatement',
            body: [
              {
                type: 'FunctionDeclaration',
                id: { type: 'Identifier', name: 'b' },
                params: [],
                body: { type: 'BlockStatement', body: [] },
              },
            ],
          },
        },
      ],
    }),
  };
  const refused = minifiedChunks(terser, { ecma: 2022 }, resolve, root).renderChunk.call(shadowed, 'h()', { fileName: 'b.js' }, {});
  await assert.rejects(refused, /Default-parameter scope collision in b\.js: f \(identifier "b"\)/);
});
