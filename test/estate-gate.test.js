import test from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const built = row => {
  const faces = new CityFaces();
  buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, ...row });
  const { position, faces: count } = faces.parts(),
    along = axis => Array.from({ length: count * 4 }, (_, i) => position[i * 3 + axis]);
  return { count, reach: axis => [Math.min(...along(axis)), Math.max(...along(axis))] };
};

test("a porter's hut stands on the ground, as wide as it is told, under a roof that stands out", () => {
  const hut = built({ kind: 'porterHut', wide: 3, deep: 2, high: 2.5 }),
    [left, right] = hut.reach(0),
    [foot, top] = hut.reach(1);
  assert.ok(foot < 0 && top > 2.5 && top < 2.8);
  assert.ok(right - left > 3 && right - left < 3.8);
  assert.ok(hut.count < 900, `${hut.count} faces`);
});

test('a wall with a name keeps its letters on its board, however long the name', () => {
  for (const text of ['PARK', 'ÇAMLIK SİTESİ', 'A VERY LONG NAME FOR A SMALL ESTATE']) {
    const wall = built({ kind: 'nameWall', text, long: 6, badge: 'fir' }),
      [left, right] = wall.reach(0);
    assert.ok(right - left < 6.2, text);
    assert.ok(wall.count > built({ kind: 'nameWall', long: 6 }).count, 'no letters');
  }
});
