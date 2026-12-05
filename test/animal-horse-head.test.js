import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { anatomy, buildOf, headMatrix, horseParts, WITHERS } from '../geometry/animal-horse-body.js';
import { EYE, closeCheekAt } from '../geometry/animal-horse-head.js';
import { EYE_TAG } from '../geometry/animal-skin.js';
import { BONE } from '../motion/quadruped.js';

test('both nostril hollows stay dark and both eyes span the sloping skull at every mesh detail', () => {
  const horse = buildOf('riding'),
    toSkull = headMatrix(anatomy(horse), WITHERS * horse.size).invert(),
    vertex = new Vector3();
  for (const detail of [0, 1, 2]) {
    const parts = horseParts(0xbc8953, 0, false, horse, detail, false);
    for (const side of [-1, 1]) {
      let darkNose = false,
        front,
        back;
      for (let i = 0; i < parts.aTag.length; i++) {
        if (parts.skinIndex[4 * i] !== BONE.head) continue;
        vertex
          .fromArray(parts.position, i * 3)
          .applyMatrix4(toSkull)
          .divideScalar(horse.head);
        if (side * vertex.x <= 0) continue;
        if (vertex.z > 0.35 && vertex.z < 0.39 && vertex.y > -0.012 && parts.color[i * 3] < 10) darkNose = true;
        if (parts.aTag[i] !== EYE_TAG || parts.color[i * 3] > 3) continue;
        if (!front || vertex.z > front.z) front = vertex.clone();
        if (!back || vertex.z < back.z) back = vertex.clone();
      }
      assert.ok(darkNose, 'the folded nostril retains its lining colour');
      assert.ok(front && back && front.z - back.z > 0.018, 'the pupil spans the eye');
      assert.ok(front.y - back.y > 0.009, 'the pupil rises towards the nose in the pitched skull frame');
    }
  }
});

test('near corneas are domed, meet both lids and show sclera only at the forward corner', () => {
  const horse = buildOf('riding'),
    toSkull = headMatrix(anatomy(horse), WITHERS * horse.size).invert(),
    parts = horseParts(0xbc8953, 0, false, horse, 2, false),
    vertex = new Vector3();
  for (const side of [-1, 1]) {
    const eyelids = new Set(),
      cornea = new Map();
    for (let i = 0; i < parts.aTag.length; i++) {
      if (parts.skinIndex[4 * i] !== BONE.head) continue;
      vertex
        .fromArray(parts.position, i * 3)
        .applyMatrix4(toSkull)
        .divideScalar(horse.head);
      if (side * vertex.x <= 0 || Math.abs(vertex.z - EYE[2]) > 0.04) continue;
      const position = parts.position.subarray(i * 3, i * 3 + 3).join(',');
      if (parts.aTag[i] === EYE_TAG) cornea.set(position, { point: vertex.clone(), red: parts.color[i * 3] });
      else eyelids.add(position);
    }

    const vertices = [...cornea.values()],
      rim = [...cornea].filter(([position]) => eyelids.has(position)).map(([, v]) => v.point);
    assert.ok(
      rim.some(p => p.y > EYE[1] + 0.01),
      'the upper lid touches the cornea',
    );
    assert.ok(
      rim.some(p => p.y < EYE[1] - 0.008),
      'the lower lid touches the cornea',
    );
    const depth = p => side * p.x + 0.19 * (p.z - EYE[2]) + 0.09 * (p.y - EYE[1]);
    const centre = vertices.find(({ point }) => Math.abs(point.z - EYE[2]) < 0.0001 && Math.abs(point.y - EYE[1]) < 0.0001);
    assert.ok(centre && depth(centre.point) > Math.max(...rim.map(depth)) + 0.004, 'the centre curves out beyond the rim');
    const sclera = vertices.filter(v => v.red > 20);
    assert.ok(sclera.length > 0 && sclera.length < rim.length / 3);
    assert.ok(sclera.every(v => v.point.z > EYE[2] + 0.02));
  }
});

test('the lid samples the exposed cheek across the same diagonal as the loft', () => {
  const grid = [
    [1, 0, 0],
    [1, 1, 0],
    [-1, 1, 0],
    [-1, 0, 0],
    [1, 0, 1],
    [2, 1, 1],
    [-1, 1, 1],
    [-1, 0, 1],
  ].flat();
  assert.equal(closeCheekAt(grid, 2, 4, 0.25, 0.75, 0), 1.25);
});
