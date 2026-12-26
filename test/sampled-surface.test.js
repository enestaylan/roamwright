import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from 'roamwright';
import { sampleSurface } from 'roamwright/geometry/shapes/sampled-surface.js';

const normalsOf = (columns, rows, pointAt, options) => {
  const builder = new GeometryBuilder();
  sampleSurface(builder, columns, rows, pointAt, [0.5, 0.5, 0.5], options);
  const { normal, position } = builder.parts(false);
  return Array.from({ length: normal.length / 3 }, (_, i) => ({
    at: [...position.slice(i * 3, i * 3 + 3)],
    n: [...normal.slice(i * 3, i * 3 + 3)],
  }));
};
// a round heap, its top row all on one point
const heap = (u, v) => [v * Math.cos(u * Math.PI * 2), 1 - v * v, v * Math.sin(u * Math.PI * 2)];

test('a surface that closes to a point has a true normal there', () => {
  for (const flip of [false, true])
    for (const [columns, rows, pointAt] of [
      [12, 4, heap],
      [4, 12, (u, v) => heap(v, u)],
    ]) {
      const corners = normalsOf(columns, rows, pointAt, { flip });
      for (const { n } of corners) assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-5, `a normal of length ${Math.hypot(...n)}`);
      const top = corners.filter(({ at }) => at[1] === 1),
        side = corners.find(({ at }) => at[1] < 1);
      assert.ok(top.length);
      for (const { n } of top) assert.ok(Math.abs(n[1]) > 0.98 && n[1] * side.n[1] > 0, `the top faces ${n}`);
    }
});
