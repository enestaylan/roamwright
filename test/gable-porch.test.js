import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layGablePorch } from '../geometry/premises/gable-porch.js';

test('a gabled porch stands on its posts, one walks under it, and its slopes look up and meet at the ridge', () => {
  const faces = new CityFaces(),
    porch = layGablePorch({ from: [4, 11], to: [4, 0], deep: 4, under: 3, rise: 1.8, y: 0.2 });
  porch.build(faces);
  const { position, normal } = faces.parts();
  assert.ok(faces.faces > 60);
  let top = -Infinity,
    up = 0;
  for (let i = 0; i < position.length; i += 3) {
    if (position[i + 1] > top) top = position[i + 1];
    if (normal[(i / 3) * 4 + 1] > 70 && position[i] > 3.9 && position[i + 1] > 4) up++;
    assert.ok(position[i] > -0.01 && position[i] < 4.35, `x ${position[i]}`);
  }
  assert.ok(Math.abs(top - (0.2 + 3 + 0.3 + 1.8)) < 0.1, `ridge at ${top}`);
  assert.ok(up >= 4);
  assert.equal(porch.name.length, 3);
  assert.ok(Math.abs(porch.name[2] - 5.5) < 1e-6 && porch.name[0] > 4);
  const [left, right, roof] = porch.solids;
  assert.ok(left.y1 <= 3.21 && right.y0 === 0.2 && roof.y0 > 3);
});

test('a raised gable carries paired slats above the lintel without posts across the opening', () => {
  const span = { from: [0, 0], to: [10, 0], deep: 3, under: 3, heel: 1, rise: 0.8, beam: 0.3, bars: 0, base: 0 },
    porch = layGablePorch({ ...span, slats: 3 }),
    plain = new CityFaces(),
    filled = new CityFaces();
  layGablePorch(span).build(plain);
  porch.build(filled);
  assert.deepEqual(porch.solids, layGablePorch(span).solids);
  assert.equal(porch.solids.filter(({ y0 }) => y0 < span.under).length, 2);
  assert.equal(filled.faces - plain.faces, 6 * 4); // four long faces on each of the six slats
  const { position } = filled.parts(),
    heights = position.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.max(...heights) - 5.15) < 0.001);
});
