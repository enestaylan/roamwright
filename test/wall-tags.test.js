import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildHouse } from '../geometry/towns/city-building.js';
import { layTag } from '../geometry/towns/wall-tags.js';

const boxOf = o => {
  const faces = new CityFaces();
  faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
  layTag(faces, o);
  const { position, normal } = faces.parts();
  assert.ok(position.every(Number.isFinite));
  for (let i = 2; i < normal.length; i += 4) assert.ok(normal[i] > 100, 'it looks out of the wall');
  const of = axis => position.filter((_, i) => i % 3 === axis);
  return {
    x: [Math.min(...of(0)), Math.max(...of(0))],
    y: [Math.min(...of(1)), Math.max(...of(1))],
    z: Math.max(...of(2)),
    many: position.length,
  };
};

test('a tag keeps to its place whatever its form, and no two are alike', () => {
  for (const o of [
    { u: 1, v: 1, wide: 1.6, high: 0.6, seed: 3 },
    { u: 1, v: 1, wide: 2.6, high: 1.2, seed: 8, form: 'swollen' },
    { u: 1, v: 1, wide: 0.5, high: 0.2, seed: 5, pen: 0.012, letters: 3 },
  ]) {
    const { x, y, z } = boxOf(o),
      slack = o.high * 0.3 + o.wide * 0.15;
    assert.ok(x[0] > 1 - slack && x[1] < 1 + o.wide + slack && y[0] > 1 - slack && y[1] < 1 + o.high + slack, JSON.stringify({ x, y }));
    assert.ok(z > 0 && z < 0.03);
  }
  assert.notDeepEqual(boxOf({ u: 0, v: 0, wide: 1, high: 1, seed: 1 }), boxOf({ u: 0, v: 0, wide: 1, high: 1, seed: 2 }));
});

test('a house shows its neglect and the marks of those who live there only where it is told to', () => {
  const facesOf = marks =>
    buildHouse({
      footprint: [[0, 0], [14, 0], [14, 10], [0, 10]], // prettier-ignore
      height: 18,
      age: 110,
      seed: 5,
      style: { like: 'apartment', extras: {}, ...(marks && { marks }) },
    }).walls.position.length;
  const plain = facesOf();
  assert.ok(facesOf({ washing: 0.6 }) > plain);
  assert.ok(facesOf({ dishes: 0.5 }) > plain);
  assert.ok(facesOf({ tags: 1 }) > plain);
});
