// Things of a street on a slope (geometry/towns/feet-on-ground.js), and those drawn in full near by and plainly from afar (buildNearAndFar, nearFarMesh).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, MeshBasicMaterial, PerspectiveCamera } from 'three';

import { solidsAround } from '../geometry/premises/around-house.js';
import { groundBearing } from '../geometry/towns/feet-on-ground.js';
import { buildInSquares, buildNearAndFar, furnishWays } from '../geometry/towns/furnished-ways.js';
import { PLAIN_KINDS } from '../geometry/towns/street-fittings.js';
import { createWorldComers, keepWith } from '../motion/visitor/world-comers.js';
import { nearFarMesh } from '../rendering/towns/near-far-mesh.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const slope = (x, z) => 3 + x * 0.06 - z * 0.04,
  row = { x: 20, z: 30, ax: 0.8, az: 0.6, pick: 0.4 },
  built = (more, heightAt) => buildInSquares([{ ...row, ...more }], { heightAt })[0],
  corners = ({ position, faces }) => Array.from({ length: faces * 4 }, (_, i) => position.slice(i * 3, i * 3 + 3));

test('on a slope each foot of a row of bicycles, a stand and a cart is on the ground, and all of it leans with them', () => {
  for (const thing of [
    { kind: 'bicycles', count: 6, parked: 1 },
    { kind: 'cart', form: 'rings' },
    { kind: 'clubStand', stand: { name: 'CHESS', tables: 2, rollUps: [{}] } },
  ]) {
    const flat = corners(built(thing, () => 0)),
      leaning = corners(built(thing, slope));
    assert.equal(leaning.length, flat.length);
    flat.forEach(([x, high, z], i) => {
      const over = leaning[i][1] - slope(x, z);
      if (high < 0.03) assert.ok(Math.abs(over - high) < 0.005, `${thing.kind}: a foot ${(over - high).toFixed(3)} m off the ground`);
    });
  }
});

test('a cabinet stands level on a slope and its plinth goes down to the ground', () => {
  const flat = corners(built({ kind: 'cabinet' }, () => 0)),
    level = corners(built({ kind: 'cabinet' }, slope)),
    top = Math.max(...flat.map(([, y]) => y)),
    tops = level.filter((_, i) => flat[i][1] > top - 1e-4).map(([, y]) => y);
  assert.ok(Math.max(...tops) - Math.min(...tops) < 1e-4);
  flat.forEach(([x, high, z], i) => {
    if (high < 1e-3) assert.ok(Math.abs(level[i][1] - slope(x, z)) < 0.005);
  });
});

test('at the edge of a terrace a thing is left as it stands, and so is one whose height is told', () => {
  const step = x => (x > 20 ? 0.6 : 0);
  for (const [more, heightAt] of [
    [{}, step],
    [{ y: 0 }, slope],
  ]) {
    const [flat, stood] = [built({ kind: 'bicycles', count: 4 }, () => 0), built({ kind: 'bicycles', count: 4, ...more }, heightAt)]; // prettier-ignore
    assert.deepEqual(stood.position, flat.position);
  }
});

test('what has two forms is drawn in full near by and plainly from afar and in its shadow, the rest always', () => {
  const rows = [
      { ...row, kind: 'bicycles', count: 5, parked: 1 },
      { ...row, x: 26, kind: 'cart', form: 'rings' },
      { ...row, x: 34, kind: 'bench' },
    ],
    [square, ...others] = buildNearAndFar(rows, { heightAt: slope }),
    whole = buildInSquares(rows, { heightAt: slope })[0].faces,
    bench = buildInSquares(rows.slice(2), { heightAt: slope })[0].faces;
  assert.equal(others.length, 0);
  assert.equal(square.shared, bench);
  assert.equal(square.faces.faces, square.plain + bench);
  assert.equal(square.shared + atOnce(square.inFull()).faces, whole);
  assert.ok(square.plain < (whole - bench) * 0.4, `${square.plain} of ${whole - bench} faces from afar`);
  const mesh = nearFarMesh(square, new MeshBasicMaterial()),
    { drawRange } = mesh.geometry,
    seenFrom = metres => {
      const eye = new PerspectiveCamera();
      eye.position.set(row.x - metres, slope(row.x, row.z), row.z);
      eye.updateMatrixWorld();
      mesh.onBeforeRender(null, null, eye);
      return [mesh.geometry.drawRange.start / 6, mesh.geometry.drawRange.count / 6];
    },
    far = [0, square.plain + bench];
  assert.deepEqual([drawRange.start / 6, drawRange.count / 6], far);
  assert.deepEqual(seenFrom(60), far);
  assert.equal(mesh.children.length, 0);
  assert.deepEqual(seenFrom(8), far); // no hole while they are built
  assert.deepEqual(seenFrom(8), [square.plain, bench]);
  assert.equal(mesh.children[0].geometry.index.count / 6, whole - bench);
  mesh.onBeforeShadow();
  assert.deepEqual([mesh.geometry.drawRange.start / 6, mesh.geometry.drawRange.count / 6], far);
  assert.equal(buildNearAndFar(rows.slice(2), { heightAt: slope })[0].plain, 0);
});

test('in a world those in full are built ahead of whoever comes near and let go behind them', async () => {
  const rows = [
      { ...row, kind: 'bicycles', count: 5, parked: 1 },
      { ...row, x: 34, kind: 'bench' },
    ],
    [square] = buildNearAndFar(rows, { heightAt: slope }),
    whole = atOnce(square.inFull()).faces,
    comers = createWorldComers(),
    group = new Group(),
    mesh = nearFarMesh(square, new MeshBasicMaterial()),
    goes = async metres => {
      for (let i = 0; i < 6; i++) {
        comers.follow(1, { x: row.x - metres, y: slope(row.x, row.z), z: row.z });
        await new Promise(done => setTimeout(done, 1));
      }
      return mesh.children.map(({ geometry }) => geometry.index.count / 6);
    };
  keepWith(group, comers);
  group.add(mesh);
  assert.deepEqual(await goes(200), []);
  assert.deepEqual(await goes(10), [whole]);
  assert.deepEqual(await goes(300), []);
});

test('every kind that has a plain form is lighter in it', () => {
  for (const kind of PLAIN_KINDS) {
    const [square] = buildNearAndFar([{ ...row, kind, parked: 1 }], { heightAt: () => 0 });
    assert.ok(square.plain > 0 && square.plain < atOnce(square.inFull()).faces * 0.8, kind);
  }
});

test('what stands before its place bars the way there', () => {
  const house = { outline: [[0, 0], [8, 0], [8, 6], [0, 6]], name: 'shop' }, // prettier-ignore
    [box] = solidsAround(house, { things: [{ thing: 'trolleys', places: [[3, 8, 0]] }] }, { trolleys: [0.6, 2, 1] }),
    outs = box.points.map(([, z]) => z);
  assert.deepEqual([Math.min(...outs), Math.max(...outs)], [8, 10]);
});

test('what would stand over the edge of a terrace goes a step aside along its own front, or nowhere where there is no room', () => {
  const heightAt = x => (x > 20.2 ? 0.8 : 0),
    bearing = groundBearing({ heightAt }),
    bin = { ...row, kind: 'bench', ax: 1, az: 0 },
    moved = bearing(bin);
  assert.ok(moved.x < 20 && moved.x > 19 && moved.z === bin.z);
  assert.equal(bearing(moved), moved);
  assert.equal(
    bearing(bin, () => false),
    null,
  );
  assert.equal(bearing({ ...bin, x: 10 }).x, 10);
  const told = { ...bin, y: 0 };
  assert.equal(bearing(told), told);
});

test('what is set out along a road over a step in the ground all stands on it', () => {
  const heightAt = (x, z) => Math.floor(x / 17) * 0.7 - Math.floor(z / 9) * 0.4,
    ways = [{ line: [[0, 0], [400, 0]], width: 7, things: [{ kind: 'bench', every: 9, side: 1, back: 2 }, { kind: 'roadLamp', every: 21, side: -1 }] }], // prettier-ignore
    bearing = groundBearing({ heightAt }),
    off = rows => rows.filter(each => bearing(each) !== each).length,
    [before, after] = [furnishWays({ ways, seed: 3 }), furnishWays({ ways, heightAt, seed: 3 })];
  assert.ok(off(before) > 2);
  assert.equal(off(after), 0);
  assert.ok(after.length > before.length * 0.8);
});
