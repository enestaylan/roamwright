/** Rows of things out of one line of data, and how a set stands them: on its ground, at a height of their own, and in a visitor's way. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { strewnRows } from '../geometry/props/strewn-rows.js';
import { standThings } from '../geometry/props/things-on-set.js';

const far = ({ x, z }) => Math.hypot(x, z);

test('as many as are told lie between the two distances, the same for the same seed', () => {
  const told = { kind: ['skull', 'bone'], count: 40, from: 3, to: 9, seed: 5 },
    rows = strewnRows(told);
  assert.equal(rows.length, 40);
  assert.ok(rows.every(row => far(row) >= 3 && far(row) <= 9));
  assert.deepEqual([rows[0].kind, rows[1].kind, rows[2].kind], ['skull', 'bone', 'skull']);
  assert.deepEqual(rows, strewnRows(told));
  assert.notDeepEqual(rows, strewnRows({ ...told, seed: 6 }));
});

test('a ring is even and looks out or in, and more of them lie near the middle where that is told', () => {
  const rows = strewnRows({ kind: 'skull', count: 12, from: 5, to: 5, even: true, faces: 'out', strays: 0, x: 2, z: 1 });
  rows.forEach(({ x, z, turn }, i) => {
    assert.ok(Math.abs(Math.hypot(x - 2, z - 1) - 5) < 1e-9);
    assert.ok(Math.abs(turn - (i / 12) * Math.PI * 2) < 1e-9);
  });
  const middle = towards => strewnRows({ kind: 'bone', count: 300, to: 10, towards }).filter(row => far(row) < 5).length;
  assert.ok(middle(2) > middle(0) * 1.5);
});

test('along a line they keep to its sides', () => {
  const rows = strewnRows({ kind: 'bone', count: 50, along: [[0, 0], [100, 0]], from: 2, to: 6 }); // prettier-ignore
  assert.ok(rows.every(({ x, z }) => x >= 0 && x <= 100 && Math.abs(z) >= 2 - 1e-9 && Math.abs(z) <= 6 + 1e-9));
  assert.ok(rows.some(({ z }) => z > 0) && rows.some(({ z }) => z < 0));
});

test('each is told words of its own, and one that may not lie where it falls moves no other', () => {
  const told = { kind: 'grave', count: 30, to: 20, told: { detail: 2 }, between: { long: [1.8, 2.4] }, among: { earth: [1, 2] }, seed: 9 },
    rows = strewnRows(told),
    kept = strewnRows({ ...told, keeps: x => x > 0 });
  assert.ok(rows.every(row => row.told.detail === 2 && row.told.long >= 1.8 && row.told.long <= 2.4 && [1, 2].includes(row.told.earth)));
  assert.ok(new Set(rows.map(row => row.told.long)).size > 20);
  assert.deepEqual(kept, rows.filter(row => row.x > 0)); // prettier-ignore
});

test('a way and a place are kept clear, counted from the middle, and nothing else is moved for it', () => {
  const told = { kind: 'bone', count: 200, to: 10, x: 50, z: 20, seed: 4 },
    all = strewnRows(told),
    kept = strewnRows({ ...told, clear: [{ line: [[0, 0], [0, 9]], wide: 4 }, { line: [[-6, 0]], wide: 3 }] }), // prettier-ignore
    free = ({ x, z }) => (z - 20 < 0 ? Math.hypot(x - 50, z - 20) : Math.abs(x - 50)) >= 2 && Math.hypot(x - 44, z - 20) >= 1.5;
  assert.ok(kept.length < all.length && kept.length > 100);
  assert.deepEqual(kept, all.filter(row => free(row) || row.z > 29.9)); // prettier-ignore
});

test('a set stands a thing at a height of its own, lays another over its slope, and is stopped by the walls of a third', () => {
  const kit = { wood: new GB(), cloth: new GB(), trim: new GB(), stone: new GB(), rubble: new GB() },
    solid = [],
    set = { Y: x => x * 0.1, build: act => void act(kit, () => 0.5), block: row => void solid.push(row) },
    [jug, scree, shell] = standThings(set, [
      { kind: 'jug', x: 5, level: 3 },
      { kind: 'scree', x: 20, onGround: true, told: { wide: 10, deep: 10, count: 12, sunk: 0 } },
      { kind: 'houseShell', x: 40, z: 2, stops: true, told: { wide: 8, deep: 6, door: 1.4, windows: 0 } },
    ]);
  assert.ok(Object.values(jug).length > 0);
  for (const { at } of scree.stones.places) assert.ok(Math.abs(at.elements[13] - at.elements[12] * 0.1) < 1e-6);
  assert.equal(solid.length, shell.walls.solids.length);
  assert.ok(solid.length >= 5, 'the front is two stretches, with the doorway between');
  for (const { x, z, hx, hz } of solid) assert.ok(Math.abs(x - 40) <= 4 && Math.abs(z - 2) <= 3 && hx > 0 && hz > 0);
});
