// What stands along the ways of a world: no foot in the air, no sign where nobody passes, none with a tree through it (geometry/towns/stands-right.js, feet-on-ground.js, geometry/maps/map-woods.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PointBuckets } from '../geometry/ground/point-buckets.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { clearOfSigns, treeClearance } from '../geometry/maps/map-woods.js';
import { standFitting } from '../geometry/towns/feet-on-ground.js';
import { farFromWay, signsAstray, thingBefore, thingsInAir } from '../geometry/towns/stands-right.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const heightAt = (x, z) => 2 + x * 0.15 + z * 0.08,
  row = { x: 12, z: 5, ax: 0.6, az: 0.8, pick: 0.4 };

test('what is built level on a slope hangs over it, and what is set there with standFitting does not', () => {
  for (const kind of ['container', 'bench', 'bicycles', 'cabinet', 'swings', 'sandpit', 'planter', 'coil']) {
    const [found] = thingsInAir(faces => buildFitting(faces, { ...row, kind, y: heightAt(row.x, row.z) }), { heightAt });
    if (kind !== 'coil') assert.ok(found?.off > 0.05, `${kind} on level feet is not found`);
    assert.deepEqual(
      thingsInAir(faces => standFitting(faces, { ...row, kind }, { heightAt }), { heightAt }),
      [],
      kind,
    );
  }
});

test('a container stands level on its slab, which reaches the ground on every side', () => {
  const [faces, bare] = [new CityFaces(), new CityFaces()];
  standFitting(faces, { ...row, kind: 'container' }, { heightAt });
  buildFitting(bare, { ...row, kind: 'container', y: 0 });
  assert.ok(faces.faces > bare.faces);
  const ys = Array.from({ length: bare.faces * 4 }, (_, i) => faces.position[i * 3 + 1] - bare.position[i * 3 + 1]);
  assert.ok(Math.max(...ys) - Math.min(...ys) < 1e-4, 'it leans');
  for (let i = bare.faces * 4; i < faces.faces * 4; i++) {
    const [x, y, z] = faces.position.slice(i * 3, i * 3 + 3);
    assert.ok(y < heightAt(x, z) + 0.6 && y > heightAt(x, z) - 0.6);
  }
  const level = new CityFaces();
  standFitting(level, { ...row, kind: 'container' }, { heightAt: () => 0 });
  assert.equal(level.faces, bare.faces); // on level ground it needs none
  standFitting(level, { ...row, kind: 'container', slab: true }, { heightAt: () => 0 });
  assert.ok(level.faces > bare.faces * 2);
});

test('a road sign in the middle of a lawn is found', () => {
  const isWay = (x, z) => Math.abs(z) < 3,
    signs = [4, 9, 30].map(z => ({ kind: 'roadSign', x: 0, z }));
  assert.ok(Math.abs(farFromWay([0, 5], isWay) - 2) < 0.3);
  assert.deepEqual(signsAstray([...signs, { kind: 'bench', x: 0, z: 30 }], { isWay }).map(({ z }) => z), [9, 30]); // prettier-ignore
});

test('a tree whose leaves would grow through a sign goes, and so does one right before it', () => {
  const sign = { x: 0, z: 0, ax: 1, az: 0, wide: 1 }, // it looks to positive z
    tree = (x, z, size = 1) => [x, 0, z, size, 0.5],
    kept = trees => clearOfSigns(trees.flat(), [sign], () => 2).length / 5;
  assert.equal(kept([tree(1, -1.5)]), 0);
  assert.equal(kept([tree(0, 3.5)]), 0);
  assert.equal(kept([tree(0, -3.5), tree(4, 0), tree(1, -1.5, 0.4)]), 3);
  assert.equal(clearOfSigns(tree(0, 1), [sign], () => 0).length, 5); // what creeps below it
});

test('a barrier before the lens is found, also where only its arm crosses the view, and a kerb or what stands behind is not', () => {
  const [boom, kerb] = [new CityFaces(), new CityFaces()];
  buildFitting(boom, { kind: 'boom', x: 0, z: 0, ax: 1, az: 0, pick: 0.4, y: 0, long: 4 });
  kerb.bar([-3, 0.05, 0], [3, 0.05, 0], 0.08);
  const before = (eye, look) => thingBefore(boom, { eye, look }, { heightAt: () => 0 }),
    arm = before([2, 1.7, 2], [2, 1, -9]);
  assert.ok(arm?.far > 1.5 && arm.far < 2.1 && arm.high > 0.6, JSON.stringify(arm));
  assert.equal(before([2, 1.7, 2], [2, 1, 9]), null);
  assert.equal(before([2, 1.7, 3.4], [2, 1, -9]), null);
  assert.equal(thingBefore(kerb, { eye: [0, 1.7, 1], look: [0, 1, -9] }, { heightAt: () => 0 }), null);
});

test('a lamp on a bank and a stand with a wheel over a kerb have every foot on the ground, and nothing reaches down over the edge of a terrace', () => {
  const bank = x => x * 0.8,
    kerb = x => (x > 0.3 ? -0.13 : 0),
    set = (thing, ground) =>
      thingsInAir(faces => standFitting(faces, { ...row, x: 0, z: 0, ...thing }, { heightAt: ground }), { heightAt: ground });
  assert.deepEqual(set({ kind: 'lamp', up: 8 }, bank), []);
  assert.deepEqual(set({ kind: 'bicycles', count: 4, parked: 1 }, kerb), []);
  assert.equal(set({ kind: 'bench' }, x => (x > 0.3 ? -2 : 0)).length, 1, 'it is told, not stretched');
});

test('sized branches reach across bucket boundaries and ground cover still leaves a clear view', () => {
  const trees = new Float32Array([8.1, 0, 0, 1.5, 0.5, -10, 0, 0, 2, 0]),
    reachOf = form => form * 8,
    free = treeClearance(trees, { reachOf, near: 2, margin: 0.25 });
  assert.equal(free(2, 0, 0.7, 2), false);
  assert.equal(free(2, 0, 0.7, 2.1), true);
  assert.equal(free(1, 0, 2.6, 0), true);
  assert.equal(free(-9.8, 0, 0.1, 0), true);
  assert.equal(free(-9.8, 0, 0.7, 4), false);
});

test('packed positions give offsets, including zero, and widen by the largest radius', () => {
  const positions = [8, 0, -2, 4, 20, 0, 0, 2],
    near = PointBuckets.fromPositions(positions, 4, 4, i => positions[i + 3]);
  assert.equal(
    near.find(5, -2, 0, () => true, true),
    0,
  );
  assert.equal(
    near.find(20, 0, 1, () => true),
    4,
  );
  assert.equal(
    near.some(8, -2, 1, () => true),
    true,
  );
  assert.throws(() => PointBuckets.fromPositions(positions, 4, 0), RangeError);
  assert.throws(() => PointBuckets.fromPositions(positions, 4), RangeError);
});

test('the form table is read once per kind and scaled for each tree', () => {
  const asked = [],
    trees = [0, 0, 0, 0.5, 0.1, 10, 0, 0, 1, 0.4, 20, 0, 0, 2, 0.9],
    free = treeClearance(trees, {
      forms: 2,
      reachOf: form => {
        asked.push(form);
        return form < 0.5 ? 4 : 0;
      },
    });
  assert.equal(free(3, 0, 1, 0), true);
  assert.equal(free(13, 0, 1, 0), false);
  assert.equal(free(22, 0, 1, 0), true);
  assert.deepEqual(asked, [0.25, 0.75]);
});
