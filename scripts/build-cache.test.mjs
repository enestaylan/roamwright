/**
 * Tests of the cache of a build's steps.
 * @module
 */

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { cachedStage, manifestOf } from './build-cache.mjs';

function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), 'rw-bundle-cache-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'out'));
  writeFileSync(join(root, 'input.txt'), 'source one\n');
  writeFileSync(join(root, 'script.mjs'), 'export const answer = 42;\n');
  return root;
}

function stage(root, calls, extra = {}) {
  return {
    name: 'test-stage',
    cwd: root,
    cacheRoot: join(root, 'cache'),
    sources: ['input.txt'],
    scripts: ['script.mjs'],
    options: { target: 'es2022' },
    versions: { renderer: '1.0.0' },
    build: async () => {
      calls.count++;
      const text = readFileSync(join(root, 'input.txt'), 'utf8');
      writeFileSync(join(root, 'out', 'result.txt'), text);
      return { value: { text }, files: ['out/result.txt'] };
    },
    ...extra,
  };
}

test('an unchanged stage hits and a changed source, option, script, or version rebuilds', async t => {
  const root = scratch(t);
  const calls = { count: 0 };
  const first = await cachedStage(stage(root, calls));
  assert.equal(first.hit, false);
  assert.equal(calls.count, 1);
  rmSync(join(root, 'out', 'result.txt'));

  const second = await cachedStage(stage(root, calls));
  assert.equal(second.hit, true);
  assert.equal(calls.count, 1, 'the unchanged builder does not run');
  assert.equal(readFileSync(join(root, 'out', 'result.txt'), 'utf8'), 'source one\n');
  assert.deepEqual(second.value, first.value);

  writeFileSync(join(root, 'input.txt'), 'source two\n');
  assert.equal((await cachedStage(stage(root, calls))).hit, false);
  assert.equal(calls.count, 2);
  assert.equal(readFileSync(join(root, 'out', 'result.txt'), 'utf8'), 'source two\n');

  assert.equal((await cachedStage(stage(root, calls, { options: { target: 'es2020' } }))).hit, false);
  assert.equal(calls.count, 3);
  writeFileSync(join(root, 'script.mjs'), 'export const answer = 43;\n');
  assert.equal((await cachedStage(stage(root, calls))).hit, false);
  assert.equal(calls.count, 4);
  assert.equal((await cachedStage(stage(root, calls, { versions: { renderer: '2.0.0' } }))).hit, false);
  assert.equal(calls.count, 5);
});

test('a release of the engine that changes only its version keeps every stage', async t => {
  const root = scratch(t);
  const calls = { count: 0 };
  const engine = join(root, 'node_modules', 'roamwright');
  mkdirSync(engine, { recursive: true });
  const release = manifest => writeFileSync(join(engine, 'package.json'), JSON.stringify({ name: 'roamwright', ...manifest }));
  for (const name of ['rollup', 'terser', '@rollup/plugin-terser', 'esbuild', 'three']) {
    mkdirSync(join(root, 'node_modules', name), { recursive: true });
    writeFileSync(join(root, 'node_modules', name, 'package.json'), JSON.stringify({ name, version: '1.0.0' }));
  }
  const built = () =>
    cachedStage(
      stage(root, calls, {
        sources: ['input.txt', manifestOf(engine)],
        resolveModule: name => join(root, 'node_modules', name, 'index.js'),
      }),
    );
  release({ version: '0.1.0', exports: './index.js' });
  await built();
  release({ version: '0.2.0', exports: './index.js' });
  assert.equal((await built()).hit, true);
  release({ version: '0.2.0', exports: './other.js' });
  assert.equal((await built()).hit, false);
  assert.equal(calls.count, 2);
});

test('matching relative inputs share an entry across checkout locations', async t => {
  const firstRoot = scratch(t);
  const secondRoot = scratch(t);
  const shared = join(firstRoot, 'shared-cache');
  const firstCalls = { count: 0 };
  const secondCalls = { count: 0 };
  await cachedStage(stage(firstRoot, firstCalls, { cacheRoot: shared }));
  const restored = await cachedStage(stage(secondRoot, secondCalls, { cacheRoot: shared }));
  assert.equal(restored.hit, true);
  assert.equal(secondCalls.count, 0);
  assert.equal(readFileSync(join(secondRoot, 'out', 'result.txt'), 'utf8'), 'source one\n');
});

test('BUNDLE_CACHE=0 always runs the builder and writes no entry', async t => {
  const root = scratch(t);
  const calls = { count: 0 };
  const previous = process.env.BUNDLE_CACHE;
  process.env.BUNDLE_CACHE = '0';
  t.after(() => {
    if (previous === undefined) delete process.env.BUNDLE_CACHE;
    else process.env.BUNDLE_CACHE = previous;
  });
  assert.equal((await cachedStage(stage(root, calls))).hit, false);
  assert.equal((await cachedStage(stage(root, calls))).hit, false);
  assert.equal(calls.count, 2);
  assert.equal(existsSync(join(root, 'cache')), false);
});

test('a corrupt stored file is not served', async t => {
  const root = scratch(t);
  const calls = { count: 0 };
  await cachedStage(stage(root, calls));
  const entry = join(root, 'cache', 'test-stage', readdirSync(join(root, 'cache', 'test-stage'))[0]);
  const stored = readFileSync(entry, 'utf8');
  for (const broken of [stored.replace('source one\n', 'source two\n'), stored.slice(0, -3), '']) {
    assert.notEqual(broken, stored);
    writeFileSync(entry, broken);
    calls.count = 0;
    assert.equal((await cachedStage(stage(root, calls))).hit, false);
    assert.equal(calls.count, 1);
    assert.equal(readFileSync(entry, 'utf8'), stored, 'it is stored anew');
  }
});

test('a stage of many outputs is one stored file, bytes and all, and takes the place of a folder an older engine kept', async t => {
  const root = scratch(t);
  const calls = { count: 0 };
  const outputs = [Buffer.from([0, 255, 10, 10]), Buffer.alloc(0), Buffer.from('last\n')];
  const many = stage(root, calls, {
    build: async () => {
      calls.count++;
      return {
        value: outputs.length,
        files: outputs.map((bytes, i) => (writeFileSync(join(root, 'out', `${i}.bin`), bytes), `out/${i}.bin`)),
      };
    },
  });
  await cachedStage(many);
  const stored = join(root, 'cache', 'test-stage');
  assert.equal(readdirSync(stored, { recursive: true }).length, 1);
  rmSync(join(root, 'out'), { recursive: true });
  assert.equal((await cachedStage(many)).hit, true);
  outputs.forEach((bytes, i) => assert.deepEqual(readFileSync(join(root, 'out', `${i}.bin`)), bytes));

  const old = join(stored, 'a'.repeat(64));
  mkdirSync(join(old, 'files'), { recursive: true });
  writeFileSync(join(old, 'files', '0'), 'x');
  utimesSync(old, 1, 1);
  await cachedStage(many);
  assert.equal(existsSync(old), false);
});

test('only the twenty most recently used entries are kept', async t => {
  const root = scratch(t);
  for (let index = 0; index < 22; index++) {
    const calls = { count: 0 };
    await cachedStage(stage(root, calls, { options: { index } }));
  }
  const entries = readdirSync(join(root, 'cache', 'test-stage'), { withFileTypes: true }).filter(entry =>
    /^[0-9a-f]{64}$/.test(entry.name),
  );
  assert.equal(entries.length, 20);
});
