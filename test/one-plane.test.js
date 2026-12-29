// Two faces that lie over each other in one plane flicker (geometry/meshes/one-plane.js): a stand-in with two ceilings in one plane is found, and the houses of
// the campus (examples/bilkent/buildings) have none, within or without.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { flickersOf, flickersOfAll, rememberTogether } from '../tools/one-plane.mjs';

const LEAST = 0.005; // square metres: a smaller piece nobody sees

// A flat piece at a height, from corner to corner, that looks up, or down as a ceiling does.
const flat = (y, [x0, z0, x1, z1], isDown = false) => {
  const corners = [
    [x0, y, z0],
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
  ];
  return new Float32Array((isDown ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).flatMap(i => corners[i]));
};
const found = (bodies, options) => {
  const finder = createPlaneFinder(options);
  for (const body of bodies) finder.add(body);
  return finder.find();
};
const LIT = { name: 'lit ceiling', stuff: 'wood', look: 0xd0a070, position: flat(3.8, [0, 0, 6, 4], true) },
  darkAt = (y, more) => ({ name: 'dark ceiling', stuff: 'wood', look: 0x403020, position: flat(y, [4, 0, 10, 4], true), ...more });

test('two ceilings in one plane are found where they cover each other', () => {
  const [pair, ...others] = found([LIT, darkAt(3.8)]);
  assert.equal(others.length, 0);
  assert.deepEqual(pair.bodies.toSorted(), ['dark ceiling', 'lit ceiling']);
  assert.ok(Math.abs(pair.area - 8) < 0.01, `${pair.area} m2`);
  assert.ok(pair.at[0] > 4 && pair.at[0] < 6);
  assert.ok(pair.normal[1] < -0.99);
});

test('a gap is enough or not by how far off one sees it', () => {
  assert.equal(found([LIT, darkAt(3.803)], { reach: 40 }).length, 0);
  assert.equal(found([LIT, darkAt(3.803)], { reach: 200 }).length, 1);
  assert.equal(found([LIT, darkAt(3.8, { lift: 8 })], { reach: 40 }).length, 0, 'one that is drawn nearer than it lies');
});

test('what nobody sees is no flicker', () => {
  assert.equal(found([LIT, darkAt(3.8, { look: LIT.look })]).length, 0, 'one stuff in one colour and light');
  assert.equal(found([LIT, darkAt(3.8, { look: LIT.look, light: 1 })]).length, 1, 'but not in another light');
  assert.equal(found([LIT, darkAt(3.8), { name: 'cloth', position: flat(3.795, [0, 0, 10, 4], true) }]).length, 0, 'behind a third');
});

// A house of three rooms, each with its table.
const tableAt = x => ({ things: [{ thing: 'highTable', places: [[x, 3]] }] }),
  PLAN = {
    name: 'House',
    outline: [[0, 0], [0, 6], [12, 6], [12, 0]],
    storeys: [{ height: 3, rooms: { cut: 'x', at: [4, 8], parts: [2, 6, 10].map((x, i) => ({ name: `room ${i}`, ...tableAt(x), doors: [{ at: [x, 0], name: `door ${i}` }] })) } }],
  }; // prettier-ignore

test('a building looked at in parts is looked at whole', () => {
  const whole = flickersOf(PLAN, { isNew: rememberTogether().isNew }),
    { isNew } = rememberTogether(),
    parts = [0, 1, 2].map(part => flickersOf(PLAN, { isNew, part: [part, 3] }));
  assert.ok(whole.triangles > 100);
  assert.equal(
    parts.reduce((sum, { triangles }) => sum + triangles, 0),
    whole.triangles,
  );
});

test('what several remember together is new once', () => {
  const one = rememberTogether(),
    beside = rememberTogether(one.buffer);
  assert.deepEqual([one.isNew('a'), beside.isNew('a'), beside.isNew('b'), one.isNew('b')], [true, false, true, false]);
});

test('no two faces of the buildings of the campus lie in one plane', async () => {
  const all = await flickersOfAll(new URL('../examples/bilkent/buildings.js', import.meta.url), {
    workers: 2,
    options: { isBare: true, least: LEAST },
  });
  assert.ok(all.length > 20);
  const wrong = all.flatMap(({ name, pairs, wrong: error }) => [
    ...(error ? [`${name}: ${error}`] : []),
    ...pairs.map(
      ({ bodies, stuffs, at, area }) =>
        `${name}: ${bodies.map((body, i) => `${body} (${stuffs[i]})`).join(' and ')}, ${area.toFixed(3)} m2 at ${at.map(value => value.toFixed(2)).join(', ')}`,
    ),
  ]);
  assert.deepEqual(wrong, [], 'node tools/one-plane.mjs examples/bilkent/buildings.js --bare tells more');
});
