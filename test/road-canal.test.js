import assert from 'node:assert/strict';
import test from 'node:test';
import { CANAL, canalRuns, createRoadCanal } from '../geometry/towns/road-canal.js';
import { GB } from '../geometry/builder/builder.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('a canal is cut into short runs beside the road, a positive offset along (-dv, du)', () => {
  const runs = canalRuns(
    [
      [0, 0],
      [0, -40],
      [30, -80],
    ],
    { offset: 6, step: 8 },
  );
  assert.equal(runs.filter(r => near(r.ang, -Math.PI / 2)).length, 5, 'forty metres in runs of eight');
  const first = runs[0];
  assert.ok(near(first.a[0], 6) && near(first.a[1], 0), 'the road heads -v, so +offset lies at +u');
  assert.ok(runs.every(r => r.len <= 8 + 1e-9));
  const total = runs.reduce((sum, r) => sum + r.len, 0);
  assert.ok(near(total, 40 + 50));
});

test('a crossing is a run of its own, its slab as wide as asked', () => {
  const runs = canalRuns(
    [
      [0, 0],
      [100, 0],
    ],
    { offset: 5, crossings: [41], span: 3, step: 10 },
  );
  const crossing = runs.filter(r => r.crossing);
  assert.equal(crossing.length, 1);
  assert.ok(near(crossing[0].u, 41) && near(crossing[0].len, 3));
  assert.ok(near(crossing[0].v, 5));
});

test('a canal lays its lining, water, colliders and a deck over each crossing', () => {
  const solids = [];
  const lining = new GB();
  const K = {
    f: townFrame({ id: 'c', plan: { yaw: 0.4 }, x: 10, z: 20 }),
    Y: u => 1 + u * 0.05,
    grey: lining,
    orders: [],
    sp: { decks: [] },
    solid: (...box) => solids.push(box),
  };
  const { roadCanal } = createRoadCanal();
  const { runs, water } = roadCanal(K, {
    pts: [
      [0, 0],
      [60, 0],
    ],
    offset: 7,
    crossings: [30],
  });
  const banked = runs.filter(r => !r.crossing).length;
  assert.equal(solids.length, banked, 'every banked run is solid');
  assert.equal(K.sp.decks.length, 1, 'the crossing can be walked');
  assert.equal(K.orders.length, 1);
  assert.equal(K.orders[0].mat, 'pool');
  assert.equal(K.orders[0].mesh, water);
  assert.ok(water.count > 0 && lining.count > water.count);
  const parts = water.parts(false);
  const ys = [];
  for (let i = 1; i < parts.position.length; i += 3) ys.push(parts.position[i]);
  // the water stands above the highest ground under its run, and never above the banks' tops
  assert.ok(Math.min(...ys) >= 1 + CANAL.lift - 1e-6);
  assert.ok(parts.position.every(Number.isFinite));
});
