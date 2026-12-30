import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { planFarWoods } from '../geometry/plants/far-woods.js';
import { createFarWalls, domeOf, mosqueParts, raiseFarBody } from '../geometry/towns/far-bodies.js';
import { buildFarHouses } from '../geometry/towns/far-houses.js';
import { planFarTraffic } from '../geometry/towns/far-traffic.js';
import { bakeTreeImpostorRow } from '../rendering/batches/tree-impostor-row.js';
import { createFarTrees } from '../rendering/plants/far-trees.js';

const raised = (part, body = {}) => {
  const walls = createFarWalls();
  raiseFarBody(walls, 'all', { x: 0, y: 0, z: 0, ...body, parts: [part] });
  return walls.close()[0];
};

// How many faces of a body look toward `middle`, by the order of their corners as by their normals.
function inward({ positions, normals }, [mx, my, mz]) {
  let count = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map(k => new THREE.Vector3().fromArray(positions, i + k)),
      out = a
        .clone()
        .add(b)
        .add(c)
        .divideScalar(3)
        .sub(new THREE.Vector3(mx, my, mz)),
      across = b.clone().sub(a).cross(c.clone().sub(a)),
      told = new THREE.Vector3().fromArray(normals, (i / 3) * 4);
    if (across.dot(out) < 0 || told.dot(out) < 0) count++;
  }
  return count;
}

test('each kind of part has all its faces outward, however it is turned', () => {
  const block = { block: [20, 10], from: 0, to: 8, wall: 0xffffff },
    outline = { outline: [[-9, -5], [9, -5], [9, 5], [-9, 5]].reverse(), to: 8, wall: 0xffffff }, // prettier-ignore
    drum = { turned: [[6, 0], [6, 8]], wall: 0xffffff }, // prettier-ignore
    vault = { turned: [[6, -10], [6, 10]], lies: 0.6, wall: 0xffffff }; // prettier-ignore
  for (const turn of [0, 1.1, -2]) {
    for (const part of [block, outline, drum]) assert.equal(inward(raised(part, { turn }), [0, 4, 0]), 0);
    assert.equal(inward(raised(vault, { turn }), [0, 0, 0]), 0);
  }
});

test('a great mosque reaches as high as it is told, with a minaret at each corner', () => {
  const parts = mosqueParts({ long: 60, deep: 60, high: 20, radius: 12, top: 44, tall: 80, isGreat: true, wall: 0xffffff, lead: 0x808080 }),
    heights = parts.filter(({ turned }) => turned).map(({ turned }) => turned.at(-1)[1]);
  assert.equal(heights.filter(height => height === 80).length, 4);
  assert.ok(Math.abs(Math.max(...heights.filter(height => height < 60)) - 44) < 1e-9);
  assert.deepEqual(domeOf(5, 10, 3).at(-1), [0, 13]);
});

test('no plain house stands in a landmark, and its file is one that no level leaves out', () => {
  const box = { x: 900, z: 0, long: 20, deep: 12, turn: 0, storeys: 4, look: 'flats' },
    marks = [{ x: 905, z: 0, clear: 40, parts: [{ block: [10, 10], to: 30, wall: 0xffffff }] }],
    { copies, walls } = buildFarHouses({ boxes: [box, { ...box, x: 1200 }], marks, heightAt: () => 5 });
  assert.equal(copies[0].places.length / 4, 1);
  assert.equal(walls[0].file, '0/marks');
  assert.equal(Math.max(...walls[0].positions.filter((_, i) => i % 3 === 1)), 35);
});

test('buses and lorries are pale or coloured, never black', () => {
  const { looks } = planFarTraffic({ roads: [{ width: 20, cars: 60, lines: [[[0, 0], [20000, 0]]] }], heightAt: () => 0, reach: 1e5 }); // prettier-ignore
  let large = 0;
  for (let i = 0; i < looks.length; i += 4)
    if (looks[i + 3]) {
      large++;
      assert.ok(looks[i] + looks[i + 1] + looks[i + 2] > 280);
    }
  assert.ok(large > 40);
});

test('the pictured trees of far woods are drawn a file at a time, where they stand', () => {
  const cone = new THREE.ConeGeometry(2, 8, 8).toNonIndexed(),
    count = cone.attributes.position.count,
    geometry = {
      position: cone.attributes.position.array.map((value, i) => (i % 3 === 1 ? value + 4 : value)),
      normal: cone.attributes.normal.array,
      color: new Float32Array(count * 3).fill(0.4),
      aLeaf: new Float32Array(count).fill(1),
    },
    row = bakeTreeImpostorRow({ geometry, silhouette: 'spire' }, { tileSize: 16, supersample: 1 }),
    parent = new THREE.Group(),
    trees = createFarTrees({ parent, conifers: [row], leafy: [row] });
  const files = planFarWoods({ kindAt: () => 'wood', heightAt: () => 7, from: 400, to: 500, fileOf: x => (x > 0 ? 'east' : 'west') });
  files.forEach(trees.add);
  assert.deepEqual(trees.group.children.map(({ name }) => name).sort(), ['east', 'west']);
  for (const mesh of trees.group.children) {
    const { places } = files.find(({ file }) => file === mesh.name);
    assert.equal(mesh.count, places.length / 4);
    assert.ok(mesh.frustumCulled && mesh.boundingSphere.center.x > 0 === (mesh.name === 'east'));
  }
  trees.dispose();
  assert.equal(parent.children.length, 0);
});

test('a skyline keeps houses by footprint and by box together while ordinary houses stay in their ring', () => {
  const box = { x: 6000, z: 0, long: 20, deep: 12, turn: 0, storeys: 4, look: 'flats' },
    outline = {
      points: [
        [6020, 0],
        [6040, 0],
        [6040, 20],
        [6020, 20],
      ],
      storeys: 5,
      look: 'flats',
    },
    { copies, walls } = buildFarHouses({
      boxes: [box, { ...box, x: 6200 }],
      outlines: [outline],
      heightAt: () => 0,
      fileOf: () => '2/4',
      skyline: [{ x: 6000, z: 0, radius: 150 }],
    });
  assert.deepEqual(copies.map(row => row.file).sort(), ['0/marks', '2/4']);
  assert.deepEqual(
    walls.map(row => row.file),
    ['0/marks'],
  );
});
