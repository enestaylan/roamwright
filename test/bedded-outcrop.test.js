import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Mesh, Raycaster, Vector3 } from 'three';
import { createRockShapes } from '../geometry/land/strata-rocks.js';
import { stoneFamily } from '../geometry/stones/stone-family.js';
import { mixedStones, wornStone } from '../geometry/land/worn-stone.js';

const triangles = geometry => (geometry.index?.count ?? geometry.attributes.position.count) / 3;
const hash = geometry => Array.from(geometry.attributes.position.array).reduce((h, v) => (Math.imul(h, 31) + Math.round(v * 1e4)) | 0, 7);

// how far a rock hangs out over itself, the mean round it: looked at level from every side, from its foot up
function overhang(geometry) {
  const p = geometry.attributes.position.array,
    mesh = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(p, 3))),
    ray = new Raycaster(),
    from = new Vector3(),
    way = new Vector3();
  let sum = 0;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI;
    way.set(-Math.cos(a), 0, -Math.sin(a));
    let least = Infinity,
      most = 0;
    for (let y = 0.02; y < 0.4; y += 0.02) {
      ray.set(from.set(3 * Math.cos(a), y, 3 * Math.sin(a)), way);
      const hit = ray.intersectObject(mesh)[0],
        reach = hit ? 3 - hit.distance : 0;
      if (reach > 0.1) least = Math.min(least, reach);
      most = Math.max(most, reach - least);
    }
    sum += most;
  }
  return sum / 24;
}

test('an outcrop is the same rock from the same seed', () => {
  const [a, b] = [createRockShapes(), createRockShapes()];
  for (const seed of [11, 23, 37]) assert.equal(hash(a.outcrop(seed)), hash(b.outcrop(seed)));
  assert.notEqual(hash(a.outcrop(11)), hash(a.outcrop(23)));
});

test('undercut beds hang over the soft ones worn back below them, near and far', () => {
  const bare = { scree: 0, undercut: 0, rubble: 0 },
    plain = createRockShapes({ shape: bare }),
    worn = createRockShapes({ shape: { ...bare, undercut: 1 } });
  for (const far of [false, true])
    for (const seed of [11, 23, 37]) {
      const [before, after] = [overhang(plain.outcrop(seed, far)), overhang(worn.outcrop(seed, far))];
      assert.ok(after > before + 0.02 && after > 0.05, `${seed}: ${before} before, ${after} after`);
    }
});

test('rubble lies on the ledges of a near outcrop, some hundred triangles of it at most, and not on its far twin', () => {
  const plain = createRockShapes({ shape: { rubble: 0 } }),
    strewn = createRockShapes({ shape: { rubble: 26 } });
  for (const seed of [11, 23, 37]) {
    const more = triangles(strewn.outcrop(seed)) - triangles(plain.outcrop(seed));
    assert.ok(more > 30 && more < 700, `${more} triangles more`);
    assert.equal(hash(strewn.outcrop(seed, true)), hash(plain.outcrop(seed, true)));
    const [a, b] = [plain.outcrop(seed), strewn.outcrop(seed)];
    a.computeBoundingBox();
    b.computeBoundingBox();
    assert.ok(
      b.boundingBox.max.y < a.boundingBox.max.y + 0.2 && b.boundingBox.max.x < a.boundingBox.max.x + 0.2,
      'rubble stands off the rock',
    );
  }
});

test('a family of unlike stones keeps each kind in its place at every distance', () => {
  const forms = [
      { made: 'slab', long: 1.2, high: 0.3, deep: 0.8 },
      { made: 'river', long: 0.9, high: 0.6, deep: 0.8 },
      { square: 2.6, long: 1, high: 0.7, deep: 0.8, wander: 0.12 },
    ],
    height = geometry => {
      geometry.computeBoundingBox();
      return geometry.boundingBox.max.y;
    };
  for (const detail of [0, 1, 2]) {
    const kin = stoneFamily(mixedStones(detail, 7, forms)).kin;
    assert.equal(kin.length, 3);
    assert.ok(height(kin[0]) < height(kin[1]) * 0.8, 'the slab is as thick as the cobble');
    assert.equal(hash(kin[2]), hash(wornStone(detail, 7 + 202, forms[2])));
  }
});

test('a natural worn stone has one of its kin newly broken, of its own size; a dressed one has only its like', () => {
  const size = geometry => {
      geometry.computeBoundingBox();
      return geometry.boundingBox.getSize(new Vector3()).toArray();
    },
    natural = { square: 2.6, long: 1, high: 0.7, deep: 0.8, wander: 0.12 };
  for (const detail of [0, 1, 2]) {
    const [own, broken, worn] = stoneFamily(wornStone(detail, 5, natural)).kin;
    assert.equal(new Set([own, broken, worn].map(hash)).size, 3);
    const [a, b] = [size(own), size(broken)];
    a.forEach((v, i) => assert.ok(b[i] < v * 1.35 && b[i] > v * 0.65, `${detail}: ${b} beside ${a}`));
  }
  assert.equal(stoneFamily(wornStone(1, 5, { ...natural, square: 5 })).kin.length, 3);
});
