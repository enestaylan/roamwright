// Data that leaves its bulk to a later part: whole at the source, slim on a built page, and whole again once it is fetched.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { heldIn, heldRest, holdBack, putBack, takeOut } from 'roamwright/runtime/loading/held-back.js';
import { writtenOut } from '../scripts/bundle.mjs';

const PATHS = ['people.*.desc', 'people.*.look', 'terms.*.1'];
const world = () => ({
  people: { smith: { name: 'The smith', desc: 'Works iron.', look: { h: 1.8 } }, child: { name: 'A child' } },
  terms: [
    ['Forge', 'Where iron is worked.', { book: 1 }],
    ['Anvil', 'It stands in the forge.'],
  ],
});

test('what is held back leaves an empty text or nothing, and comes back as it was', () => {
  const slim = world(),
    rest = takeOut(slim, PATHS);
  assert.deepEqual(slim, {
    people: { smith: { name: 'The smith', desc: '' }, child: { name: 'A child' } },
    terms: [
      ['Forge', '', { book: 1 }],
      ['Anvil', ''],
    ],
  });
  assert.ok(!('child' in rest.people), 'nothing is kept for a record that holds nothing back');
  assert.deepEqual(putBack(slim, JSON.parse(JSON.stringify(rest)), PATHS), world());
});

test('at its source the data is whole, and its hold says so', async () => {
  const root = world(),
    hold = holdBack(root, PATHS);
  assert.ok(hold.whole);
  assert.equal(await hold.load(), root);
  assert.deepEqual(heldIn(hold), { root, paths: PATHS });
  for (const other of [undefined, null, 3, 'text', {}, []]) assert.equal(heldIn(other), undefined);
});

test('a built hold fetches its part once, into the objects already held, and asks again after a failure', async () => {
  const root = world(),
    rest = takeOut(root, PATHS),
    { smith } = root.people;
  let asked = 0;
  const hold = heldRest(root, PATHS, async () => {
    if (++asked === 1) throw new Error('no answer');
    return rest;
  });
  await assert.rejects(hold.load(), /no answer/);
  assert.ok(!hold.whole && smith.desc === '');
  await Promise.all([hold.load(), hold.load()]);
  await hold.load();
  assert.equal(asked, 2);
  assert.ok(hold.whole);
  assert.equal(smith.desc, 'Works iron.');
  assert.deepEqual(root, world());
});

test('the build writes a module of values without what it holds back, and that as a part', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'held-back-'));
  try {
    const source = join(folder, 'world.mjs'),
      kept = pathToFileURL(join(import.meta.dirname, '../runtime/loading/held-back.js')).href;
    // two records that are one object: what is taken from one must not be missing from the other
    writeFileSync(
      source,
      `import { holdBack } from ${JSON.stringify(kept)};
const twin = { name: 'Twin', desc: 'One of two.' };
export const people = { a: twin, b: twin };
export const rest = holdBack(people, ['*.desc']);
export const count = 2;`,
    );
    const pieces = new Map(),
      text = await writtenOut(source, pieces);
    assert.ok(!text.includes('One of two.') && text.includes('export const count = 2;'));
    assert.match(text, /export const rest = heldRest\(people, \["\*\.desc"\], \(\) => import\("split:.*\/rest\.js"\)/);
    const [[, part]] = pieces;
    assert.equal(part.match(/One of two\./g).length, 2);
    writeFileSync(
      join(folder, 'loose.mjs'),
      `import { holdBack } from ${JSON.stringify(kept)}; export const rest = holdBack({}, ['*.desc']);`,
    );
    await assert.rejects(writtenOut(join(folder, 'loose.mjs'), pieces), /does not export/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
