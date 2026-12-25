import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { createFallingStones } from '../rendering/effects/falling-stones.js';

// Where every stone is, and how large.
function stonesOf({ group }) {
  const matrix = new Matrix4(),
    found = [];
  for (const mesh of group.children)
    for (let i = 0; i < mesh.count; i++) {
      const at = new Vector3(),
        size = new Vector3();
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(at, new Quaternion(), size);
      found.push({ at, size: size.x });
    }
  return found;
}

test('as many stones are in the air as told, between the mouth and what lies under the ground', () => {
  const fall = createFallingStones({ count: 50, mouth: [10, 6], spread: [40, 20], height: 80, under: 4, least: 1, most: 3 });
  for (const seconds of [0, 7, 500]) {
    fall.update(seconds);
    const stones = stonesOf(fall);
    assert.equal(stones.length, 50);
    for (const { at, size } of stones) {
      assert.ok(at.y <= 80 && at.y >= -4, `${at.y}`);
      assert.ok(Math.abs(at.x) <= 20 && Math.abs(at.z) <= 10);
      assert.ok(size <= 3);
    }
  }
});

test('each falls on its way, and a moment is the same whenever it is asked for', () => {
  const fall = createFallingStones({ count: 9, height: 60, speed: 4 });
  fall.update(1);
  const before = stonesOf(fall);
  fall.update(1.2);
  const after = stonesOf(fall);
  assert.ok(before.filter(({ at }, i) => after[i].at.y < at.y).length >= 8, 'all but one that has just begun again');
  fall.update(1);
  assert.deepEqual(stonesOf(fall), before);
});

test('a world may draw them in its own material, which is its own to let go', () => {
  const material = new MeshBasicMaterial(),
    fall = createFallingStones({ count: 2, material });
  let gone = false;
  material.addEventListener('dispose', () => (gone = true));
  assert.equal(fall.group.children.length, 2, 'no empty draw call');
  assert.equal(fall.group.children[0].material, material);
  fall.dispose();
  assert.equal(gone, false);
});
