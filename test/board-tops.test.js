// The boards a place's furniture is found by, in what a builder made of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readTops, readTopsPaced } from '../geometry/rooms/board-tops.js';
import { GB } from '../geometry/builder/builder.js';
import { TRS } from '../geometry/builder/primitives.js';

const WOOD = [0.4, 0.3, 0.2],
  groundAt = () => 1,
  near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) < by, `${a} and not ${b}`);
function found(build, at = {}) {
  const wood = new GB(),
    group = new THREE.Group(),
    tops = [];
  build(wood);
  wood.mesh(new THREE.MeshBasicMaterial(), group, false);
  group.position.set(at.x ?? 0, at.y ?? 1, at.z ?? 0);
  group.rotation.y = at.turn ?? 0;
  readTops(tops, group, { groundAt });
  return { tops, group };
}

test('a table is found with its size, its turn and its underside; its legs, a rail, a floor and a step are not', () => {
  const { tops } = found(
    wood => {
      wood.box(0, 0.7, 0, 1.6, 0.06, 0.8, WOOD, 0.4);
      for (const x of [-0.7, 0.7]) wood.box(x, 0, 0, 0.08, 0.7, 0.08, WOOD);
      wood.box(0, 1, 2, 2, 0.05, 0.05, WOOD); // a rail,
      wood.box(0, 0, 0, 12, 0.1, 12, WOOD); // the floor
      wood.box(4, 0, 0, 1, 0.2, 1, WOOD); // and a step
    },
    { x: 5, z: -3, turn: 0.3 },
  );
  assert.equal(tops.length, 1);
  const [it] = tops;
  near(it.x, 5);
  near(it.z, -3);
  near(it.top, 1.76);
  near(it.under, 1.7);
  near(Math.max(it.hx, it.hz), 0.8);
  near(Math.min(it.hx, it.hz), 0.4);
  // its long way runs as the box's does, turned by the group's turn and its own
  const long = it.hx > it.hz ? [it.c, -it.s] : [it.s, it.c];
  near(Math.abs(long[0] * Math.cos(0.7) - long[1] * Math.sin(0.7)), 1);
});

test('planks side by side are one board, and a round top is as wide as a square of its size', () => {
  const planks = found(wood => {
    for (let i = 0; i < 5; i++) wood.box(-0.32 + i * 0.16, 0.7, 0, 0.15, 0.04, 1.8, WOOD);
  }).tops;
  assert.equal(planks.length, 1);
  near(Math.min(planks[0].hx, planks[0].hz), 0.395);
  near(Math.max(planks[0].hx, planks[0].hz), 0.9);
  const round = found(wood => wood.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 16), WOOD, TRS(2, 0.38, 0, 1, 0.76, 1))).tops;
  assert.equal(round.length, 1);
  near(round[0].x, 2);
  near(round[0].top, 1.76);
  near(round[0].hx, 0.44, 0.02);
});

test('a wall in courses has one top, at its head, and a box on a table leaves the table its own', () => {
  const wall = found(wood => {
    for (let i = 0; i < 5; i++) wood.box(0, i * 0.4, 0, 3, 0.4, 0.4 + 0.01 * (i % 2), WOOD);
  }).tops;
  assert.deepEqual(
    wall.map(({ top, under }) => [Math.round(top * 100), Math.round(under * 100)]),
    [[300, 100]],
  );
  const low = found(wood => {
    for (let i = 0; i < 2; i++) wood.box(0, i * 0.4, 0, 3, 0.4, 0.4, WOOD);
  }).tops;
  assert.equal(low.length, 1);
  near(low[0].top, 1.8);
  near(low[0].under, 1);
  const table = found(wood => wood.box(0, 0.7, 0, 1.6, 0.06, 0.8, WOOD).box(0, 0.76, 0, 0.3, 0.3, 0.3, WOOD)).tops;
  assert.deepEqual(
    table.map(({ top }) => Math.round((top - 1) * 100)),
    [76, 106],
  );
});

test("a chair's seat is a board and its back a panel, its legs and its rungs nothing", () => {
  const { tops } = found(wood => {
    wood.box(0, 0.42, 0, 0.46, 0.05, 0.46, WOOD);
    wood.box(0, 0.6, -0.21, 0.42, 0.42, 0.035, WOOD);
    for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) wood.box(x, 0, z, 0.04, 0.42, 0.04, WOOD);
    wood.box(0, 0.35, 0.2, 0.4, 0.04, 0.03, WOOD);
  });
  assert.deepEqual(
    tops.map(({ top, thin }) => [Math.round((top - 1) * 100), thin]),
    [
      [47, false],
      [102, true],
    ],
  );
});

test('it is read once, and what was told by hand is not told again', () => {
  const { tops, group } = found(wood => wood.box(0, 0.7, 0, 1, 0.06, 1, WOOD));
  assert.equal(readTops([], group, { groundAt }), 0);
  const again = found(wood => wood.box(0, 0.7, 0, 1, 0.06, 1, WOOD)).group,
    told = [...tops];
  again.children[0].geometry = again.children[0].geometry.clone();
  const fresh = new THREE.Mesh(again.children[0].geometry, new THREE.MeshBasicMaterial());
  fresh.position.y = 1;
  assert.equal(readTops(told, fresh, { groundAt }), 0);
  assert.equal(told.length, 1);
});

test('a table whose mesh keeps its own matrix is read where the groups about it stand, whichever mesh of theirs is read first', () => {
  const land = new THREE.Group(),
    inn = new THREE.Group(),
    porch = new THREE.Group(),
    tables = [0, 3].map(x => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.8).translate(x, 0.77, 0), new THREE.MeshStandardMaterial());
      mesh.matrixAutoUpdate = false;
      return mesh;
    }),
    tops = [];
  inn.position.set(40, 2, -30);
  porch.position.set(0, 0, 5);
  land.add(inn.add(porch.add(...tables)));
  for (const mesh of tables) readTops(tops, mesh, { groundAt: () => 2 });
  assert.deepEqual(
    tops.map(it => [it.x, it.top, it.z].map(v => +v.toFixed(3))),
    [
      [40, 2.8, -25],
      [43, 2.8, -25],
    ],
  );
});

test('read in breaths, a big mesh gives the same boards, and is never read for long without one', async () => {
  const tables = wood => {
      for (let i = 0; i < 600; i++) {
        wood.box((i % 30) * 4, 0.7, Math.floor(i / 30) * 4, 1.6, 0.06, 0.8, WOOD, i * 0.1);
        for (const x of [-0.7, 0, 0.7]) wood.box((i % 30) * 4 + x, 0, Math.floor(i / 30) * 4, 0.08, 0.7, 0.08, WOOD);
      }
    },
    { tops } = found(tables, { turn: 0.3 }),
    paced = [],
    wood = new GB(),
    group = new THREE.Group();
  let breaths = 0;
  tables(wood);
  wood.mesh(new THREE.MeshBasicMaterial(), group, false);
  group.position.y = 1;
  group.rotation.y = 0.3;
  const told = await readTopsPaced(paced, group, { groundAt }, async () => void breaths++);
  assert.equal(told, 600);
  assert.deepEqual(paced, tops);
  assert.ok(breaths >= (600 * 4 * 12) / 2000, `${breaths} breaths`);
});
