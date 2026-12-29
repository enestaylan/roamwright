/** Projecting trim meets around a bend, clears openings and stops a visitor at its outer face. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFront } from '../geometry/premises/front-faces.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';

const bands = { low: 0.3, high: 1.4, out: 0.6, topOut: 0.35, splay: Math.PI / 4, solid: true };
const front = (from, to) => {
  const faces = new CityFaces();
  buildFront(faces, { from, to, levels: [0, 4], words: { bands }, holes: [] }, { foot: 0, crowned: false });
  return faces.parts();
};

test('both edges of the fascia meet around a right angle', () => {
  for (const { position, faces } of [front([0, 0], [0, 6]), front([0, 6], [8, 6])]) {
    for (const [depth, y] of [
      [bands.out, bands.low],
      [bands.topOut, bands.high],
    ]) {
      let seen = false;
      for (let i = 0; i < faces * 12; i += 3)
        if (Math.hypot(position[i] + depth, position[i + 1] - y, position[i + 2] - 6 - depth) < 1e-5) seen = true;
      assert.ok(seen, 'joint at ' + y);
    }
  }
});

const hall = piers =>
  readBuilding({
    name: 'Gallery',
    outline: [
      [0, 0],
      [0, 6],
      [8, 6],
      [8, 0],
    ],
    storeys: [{ height: 4, rooms: { name: 'hall', doors: [{ at: [4, 6], wide: 2 }] } }],
    front: { windows: null },
    fronts: [{ near: [4, 6], bands, piers }],
  });

test('the band returns square at either jamb and a splayed pier cannot seal the opening', () => {
  const building = hall({ at: [1, 4, 7], solid: true, splay: -Math.atan(0.25), width: 0.8, out: 0.4 }),
    trim = buildingSolids(building).filter(row => row.points.some(([, z]) => z > 6.1)),
    spans = trim.map(({ points }) => points.slice(1, 3).map(([x]) => Number(x.toFixed(3))));
  assert.deepEqual(spans, [
    [0.7, 1.3],
    [6.7, 7.3],
    [-0.6, 3],
    [5, 8.6],
  ]);
  for (const part of trim.slice(2)) assert.deepEqual([part.y0, part.y1], [bands.low, bands.high]);
  assert.throws(() => buildingSolids(hall({ at: [1], width: 0.1, out: 1, splay: -0.5, solid: true })), /splay/);
});
