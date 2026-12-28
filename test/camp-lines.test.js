import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createPassingSolids } from '../motion/solids/passing-solids.js';
import { createCampLines } from '../rendering/props/camp-lines.js';

test('a rampart waits until its works are raised, then is drawn in a bank, posts and stakes', async () => {
  const material = new THREE.MeshBasicMaterial(),
    drawn = [],
    lines = createCampLines({
      cookfire() {},
      woodpile() {},
      earth: material,
      timber: material,
      stakes: (part, stakes) => drawn.push(stakes.length),
    }),
    raised = [],
    works = lines.worksOf({ whenRaised: shape => raised.push(shape) }),
    at = { x0: 0, z0: 0, Y: () => 0, ry: 0, world: (x, z) => [x, z] },
    group = new THREE.Group();
  lines.rampart(works, { at, camp: { width: 60, depth: 40 }, gates: ['front'], random: () => 0.5 });
  assert.equal(raised.length, 1);
  raised[0]();
  await lines.raiseWorks(works, group, async () => {});
  assert.ok(group.children.length === 2 && drawn[0] > 10 && works.stakes.length === 0);
});

test('passing walls stop a visitor only while they stand, also those filed later', () => {
  const colliders = [],
    walls = createPassingSolids(box => colliders.push(box));
  walls.file([{ x: 4, z: 0, hx: 3, hz: 0.4, rot: Math.PI / 2 }]);
  walls.show(false);
  walls.file([{ x: 9, z: 0, hx: 2, hz: 2 }]);
  assert.ok(colliders.every(({ hx }) => hx < 0));
  walls.show(true);
  assert.deepEqual(
    colliders.map(({ hx }) => hx),
    [3, 2],
  );
  assert.ok(Math.abs(colliders[0].s - 1) < 1e-9);
});
