import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildLathWalk } from '../geometry/towns/lath-walk.js';

const heightAt = (x, z) => z * 0.1,
  build = walk => {
    const faces = new CityFaces(),
      { solids } = buildLathWalk(faces, { heightAt, ...walk }),
      { position, faces: count } = faces.parts();
    return { solids, count, at: Array.from({ length: count * 4 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]) };
  };

test('a walk under laths goes with the ground and keeps its breadth and its height round a bend', () => {
  const { solids, at, count } = build({ line: [[0, 0], [10, 0], [10, 12]], wide: 2.4, high: 2.4 }); // prettier-ignore
  for (const [x, y, z] of at) assert.ok(y > heightAt(x, z) - 0.6 && y < heightAt(x, z) + 2.8, `${[x, y, z]}`);
  const middles = solids.map(({ points }) => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / 4));
  assert.ok(
    middles.some(([x, z]) => Math.abs(x - 8.8) < 0.01 && Math.abs(z - 1.2) < 0.01),
    'a post in the inner corner',
  );
  for (const [x, z] of middles) {
    const off = Math.min(z >= -1.21 && x <= 11.21 ? Math.abs(z) : 9, Math.abs(x - 10));
    assert.ok(off > 1.15 && off < 1.75, `${[x, z]} stands ${off} m from the middle`);
  }
  assert.ok(solids.length >= 18 && count < 1200, `${solids.length} posts, ${count} faces`);
});

test('its laths are as near to each other as told', () => {
  const [many, few] = [0.3, 1.2].map(lath => build({ line: [[0, 0], [6, 0]], lath }).count); // prettier-ignore
  assert.ok(many > few * 1.6);
});
