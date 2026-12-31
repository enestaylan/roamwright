import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { stone as stonePart } from '../geometry/props/rock-parts.js';
import { drawStonesWith, partStones } from '../geometry/stones/loose-stones.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { TRS } from '../geometry/builder/primitives.js';
import { MASS_KIND, enterStone, looseStones, stonesNoted } from '../geometry/stones/stone-family.js';
import { settleStones, settleStonesUnder } from '../geometry/stones/stone-rest.js';
import { stoneShape } from '../geometry/stones/stones.js';
import { createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';

const block = new THREE.BoxGeometry(1, 1, 1),
  stone = enterStone(stoneShape('broken', { seed: 3 }), 'broken'),
  crag = enterStone(stoneShape('broken', { seed: 4 }), MASS_KIND),
  walls = drawStonesWith(new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ name: 'rock' })),
  numbersOf = geometry => (geometry.index?.count ?? geometry.attributes.position.count) * 3,
  // two blocks with a stone between them, and a piece of a mass after them
  heap = () =>
    new GB()
      .add(block, [1, 0, 0], TRS(0, 0, 0, 1, 1, 1))
      .add(stone, [0, 1, 0], TRS(5, 0.5, 0, 1, 1, 1))
      .add(block, [0, 0, 1], TRS(9, 0, 0, 1, 1, 1))
      .add(crag, [0, 1, 0], TRS(20, 0, 0, 1, 1, 1));

test('the stones among what is built are drawn as rock, and every triangle once', () => {
  const whole = heap().parts(true),
    mesh = heap().mesh(walls, null),
    [stones] = mesh.children;
  assert.equal(mesh.material, walls);
  assert.equal(stones.material.name, 'rock');
  assert.equal(mesh.geometry.attributes.position.array.length, 2 * numbersOf(block));
  assert.equal(stones.geometry.attributes.position.array.length, numbersOf(stone) + numbersOf(crag));
  assert.deepEqual([mesh.castShadow, mesh.receiveShadow], [stones.castShadow, stones.receiveShadow]);
  const { built, stones: loose } = partStones(whole),
    first = numbersOf(block),
    end = first + numbersOf(stone);
  for (const name of ['position', 'normal', 'color']) {
    assert.deepEqual([...loose[name].subarray(0, end - first)], [...whole[name].subarray(first, end)], name);
    assert.deepEqual([...built[name].subarray(first)], [...whole[name].subarray(end, end + first)], name);
  }
});

test('a normal and a colour of four bytes go with their corner, and rock is given no tag', () => {
  const { built, stones } = partStones({ ...heap().parts(true, true), aTag: new Float32Array(heap().count / 3).fill(2) }),
    corners = stones.position.length / 3;
  assert.equal(stones.normal.length, 4 * corners);
  assert.equal(stones.color.length, 4 * corners);
  assert.equal(stones.aTag, undefined);
  assert.equal(built.aTag.length, built.position.length / 3);
});

test('a stone among triangles that share their corners is still drawn as rock, and they still share them', () => {
  const into = heap(),
    first = into.count / 3;
  for (const [x, z] of [[0, 0], [1, 0], [1, 1], [0, 1]]) into.raw(x, 30, z, 0, 1, 0, 1, 1, 1); // prettier-ignore
  into.triangles(first, [0, 2, 1, 0, 3, 2]);
  into.add(stone, [0, 1, 0], TRS(40, 0, 0, 1, 1, 1));
  const { built, stones } = partStones(into.parts(true)),
    corners = (2 * numbersOf(block)) / 3;
  assert.equal(built.position.length / 3, corners + 4);
  assert.deepEqual([...built.index.subarray(corners)], [0, 2, 1, 0, 3, 2].map(k => corners + k)); // prettier-ignore
  assert.equal(stones.index, undefined); // each of a stone's corners is its own
  assert.equal(stones.position.length, 2 * numbersOf(stone) + numbersOf(crag));
});

test('what is told of no rock, holds no stone or is of a piece with it stays one mesh; stones alone are one of rock', () => {
  assert.equal(heap().mesh(new THREE.MeshBasicMaterial(), null).children.length, 0);
  assert.equal(new GB().add(block, [1, 1, 1], TRS(0, 0, 0, 1, 1, 1)).mesh(walls, null).children.length, 0);
  assert.equal(partStones({ ...heap().parts(true), aPaint: new Uint8Array(3) }), null);
  const alone = new GB().add(stone, [1, 1, 1], TRS(0, 0, 0, 1, 1, 1)).mesh(walls, null);
  assert.equal(alone.material.name, 'rock');
  assert.equal(alone.children.length, 0);
});

test('stones drawn apart are still let down into their ground, and the pieces of a mass stay', () => {
  const group = new THREE.Group(),
    mesh = heap().mesh(walls, group),
    { array } = mesh.children[0].geometry.attributes.position,
    before = array.slice(),
    free = numbersOf(stone);
  assert.deepEqual(stonesNoted(array), [0, free]);
  assert.deepEqual(looseStones(array), [0, free + numbersOf(crag)]);
  assert.equal(
    settleStonesUnder(group, () => 0),
    1,
  );
  assert.notDeepEqual([...array.subarray(0, free)], [...before.subarray(0, free)]);
  assert.deepEqual([...array.subarray(free)], [...before.subarray(free)]);
});

test('a house kit hands over the stones among its walls beside them', () => {
  const kits = createHouseKitMeshes({ materials: { stone: walls }, surfaceUniforms: {}, warmDraw: () => false }),
    parent = new THREE.Group(),
    meshes = kits.kitMeshes({ [KIT_KEYS.indexOf('stone')]: heap().parts(true) }, parent);
  assert.deepEqual(
    meshes.map(mesh => mesh.material.name),
    ['', 'rock'],
  );
  assert.deepEqual(parent.children, meshes);
});

test('what is built as one uncut stone is drawn with the rock, and what is built round it with the wall', () => {
  const builder = new GB();
  builder.add(block, [1, 1, 1], TRS(0, 0, 0, 4, 1, 1));
  builder.addUncut(() => builder.add(block, [0.5, 0.5, 0.5], TRS(0, 2, 0, 4, 0.5, 1)));
  builder.addUncut(() => {}); // nothing at all is no stone
  const { built, stones } = partStones(builder.parts(false));
  assert.equal(built.position.length, stones.position.length);
  assert.ok(Math.min(...stones.position.filter((_, i) => i % 3 === 1)) > 1.7);
});

test('a stone that is rooted in the rock stays as it is told where a loose one is let down into the slope', () => {
  const slope = x => x * 0.4,
    topOf = rooted => {
      const kit = new GB();
      stonePart(kit, { rooted, made: 'block', wide: 3, high: 4, deep: 3, sunk: 0.25, level: 0.1 });
      settleStones(kit, slope);
      const { position } = kit.parts();
      return Math.max(...position.filter((_, i) => i % 3 === 1));
    };
  assert.ok(Math.abs(topOf(true) - 4) < 1e-4);
  assert.ok(Math.abs(topOf(false) - 4) > 0.1);
});

test('stones let down over frames lie as those let down at once, with many a breath between', async () => {
  const slope = (x, z) => x * 0.3 - z * 0.1,
    strewn = () => {
      const kit = new GB();
      for (let i = 0; i < 90; i++) kit.add(stone, [0, 1, 0], TRS((i % 10) * 6, 0.5, Math.floor(i / 10) * 6, 1, 1, 1));
      return kit;
    },
    [atOnce, overFrames] = [strewn(), strewn()];
  let breaths = 0;
  const moved = settleStones(atOnce, slope);
  assert.ok(moved > 0);
  assert.equal(await settleStones(overFrames, slope, undefined, async () => void breaths++), moved);
  assert.ok(breaths > 9, `${breaths} breaths`);
  assert.deepEqual(overFrames.parts(), atOnce.parts());
  assert.equal(await settleStones(overFrames, slope, undefined, async () => {}), 0); // each is let down once
});

test('one large material yields within a builder and a pooled kit without changing the mesh or its loose stones', async () => {
  const material = drawStonesWith(new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial({ name: 'rock' }));
  material.userData.wornMarks = 'normal';
  const kits = createHouseKitMeshes({ materials: { stone: material } }),
    row = () => {
      const builder = heap();
      for (let i = 0; i < 220; i++) builder.add(block, [1, 1, 1], TRS(i * 2, 5, 0, 1, 1, 1));
      return builder;
    },
    parts = { [KIT_KEYS.indexOf('stone')]: row().parts(true) },
    arrays = ({ geometry, material }) => [material.name, geometry.index?.array, ...Object.values(geometry.attributes).map(a => a.array)];
  let calls = 0;
  const breathe = async () => {
    calls++;
  };
  const parent = new THREE.Group(),
    paced = await row().mesh(material, parent, true, { breathe }),
    direct = row().mesh(material);
  assert.ok(calls > 1);
  assert.deepEqual(parent.children, [paced]);
  assert.deepEqual([paced, ...paced.children].map(arrays), [direct, ...direct.children].map(arrays));
  calls = 0;
  const meshes = await kits.kitMeshesPaced(parts, new THREE.Group(), breathe);
  assert.ok(calls > 1);
  assert.deepEqual(meshes.map(arrays), kits.kitMeshes(parts, new THREE.Group()).map(arrays));
});
