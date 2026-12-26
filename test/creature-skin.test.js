import assert from 'node:assert/strict';
import test from 'node:test';
import { createCreatureField } from '../geometry/bodies/creature-field.js';
import { skinFrom, skinNet } from '../geometry/animals/creature-skin.js';
import { atOnce } from '../runtime/frames/in-steps.js';

// A body of a trunk and two limbs, one to each side: bone 0 the trunk's, 1 the limb of x > 0, 2 its twin.
const plan = () => ({
  field: createCreatureField([
    {
      loft: [
        [0.7, -0.4, 0.05, 0.05, 0.05, 2, 2],
        [0.7, -0.2, 0.16, 0.16, 0.14, 2, 2],
        [0.7, 0.2, 0.16, 0.16, 0.14, 2, 2],
        [0.7, 0.4, 0.05, 0.05, 0.05, 2, 2],
      ],
      bone: 0,
    },
    {
      muscle: [
        [0.1, 0.65, 0, 0.07],
        [0.12, 0.4, 0, 0.05],
        [0.12, 0.05, 0, 0.04],
      ],
      k: 0.05,
      bone: 1,
    },
    { ball: [0, 0.8, 0.3], r: [0.03, 0.03, 0.03], cut: true, k: 0.01 },
  ]),
  spacing: { x: () => 0.02, y: () => 0.02, z: () => 0.02 },
  bones: 3,
  mirror: bone => [0, 2, 1][bone],
  fine: () => 0.008,
  supple: () => 0.05,
});

test('a skin is closed, faces outward, is the same on both sides, and follows its bones, at every level', () => {
  const { field } = plan(),
    net = atOnce(skinNet(plan())),
    near = atOnce(skinFrom(plan(), 4000, net));
  for (const [target, side] of [
    [4000, net],
    [1200, net],
    [400, net],
    [400, near.half],
  ]) {
    const { position: P, normal: N, index, skinIndex, skinWeight, open } = atOnce(skinFrom(plan(), target, side)),
      points = P.length / 3,
      edges = new Map();
    assert.ok(index.length / 3 <= target * 1.02, `${index.length / 3} triangles of ${target}`);
    for (let c = 0; c < index.length; c++) {
      const a = index[c],
        b = index[c % 3 === 2 ? c - 2 : c + 1];
      assert.notEqual(a, b);
      edges.set(a * points + b, (edges.get(a * points + b) ?? 0) + 1);
    }
    // no hole and no fold: every edge is walked once each way
    for (const [edge, times] of edges) {
      assert.equal(times, 1);
      assert.equal(edges.get((edge % points) * points + Math.floor(edge / points)), 1);
    }
    let volume = 0;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => P.subarray(index[t + k] * 3, index[t + k] * 3 + 3));
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    assert.ok(volume > 0.02, 'the triangles face outward');
    const places = new Set();
    for (let i = 0; i < points; i++) places.add([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map(v => Math.round(v * 1e5) + 0).join());
    for (let i = 0; i < points; i++) {
      const [x, y, z] = P.subarray(i * 3, i * 3 + 3);
      assert.ok(places.has([-x, y, z].map(v => Math.round(v * 1e5) + 0).join()), 'every point has its image');
      assert.ok(Math.abs(field.at(x, y, z)) < 0.012, 'the points lie on the body');
      assert.ok(Math.abs(Math.hypot(...N.subarray(i * 3, i * 3 + 3)) - 1) < 1e-4);
      assert.equal(
        skinWeight.subarray(i * 4, i * 4 + 4).reduce((a, b) => a + b),
        255,
      );
      assert.ok(open[i] >= 0 && open[i] <= 1);
      // a limb's own end follows its own side's bone alone
      if (y < 0.2) assert.equal(skinIndex[i * 4], x > 0 ? 1 : 2);
    }
  }
});

test('a list of the parts near a place holds the part that bends round it, so that a ray from there still meets the skin', () => {
  // an arch, and a groove in the open space under it, which takes nothing away but lies nearer than any piece of the arch
  const field = createCreatureField([
      {
        loft: [
          [0, -2, 0.1, 0.1, 0.1],
          [2, 0, 0.1, 0.1, 0.1],
          [0, 2, 0.1, 0.1, 0.1],
        ],
        k: 0.01,
      },
      { ball: [0, 0.5, 0], r: [0.05, 0.05, 0.05], cut: true, k: 0.01 },
    ]),
    list = field.near(0, 0.6, 0, 0.3);
  for (const y of [0.4, 0.6, 0.9, 1.4]) assert.ok(Math.abs(field.at(0, y, 0, list) - field.at(0, y, 0)) < 1e-9, `at ${y}`);
});

test('a muscle keeps its thickness where its line runs level along the body', () => {
  const field = createCreatureField(
    [
      {
        muscle: [
          [0, 0.86, -0.59, 0.026],
          [0, 0.83, -0.72, 0.026],
          [0, 0.83, -0.79, 0.026],
          [0, 0.86, -0.92, 0.026],
        ],
      },
    ],
    { axes: 3 },
  );
  for (let z = -0.6; z > -0.91; z -= 0.01) {
    const inside = [];
    for (let y = 0.75; y < 0.95; y += 0.001) if (field.at(0, y, z) < 0) inside.push(y);
    const thick = inside.at(-1) - inside[0];
    assert.ok(thick > 0.045 && thick < 0.062, `${thick.toFixed(3)} thick at ${z.toFixed(2)}`);
  }
});
