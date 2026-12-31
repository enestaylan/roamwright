import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { cofferedCeiling } from '../geometry/premises/coffered-ceiling.js';
import { layHandRail } from '../geometry/premises/hand-rail.js';
import { slatGate } from '../geometry/towns/slat-gate.js';
import { polygonArea } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';

const isWhole = faces => {
    const { position, faces: count } = faces.parts();
    return count > 0 && position.every(Number.isFinite);
  },
  heights = faces => Array.from(faces.parts().position).filter((_, i) => i % 3 === 1);

test('a hand rail runs home into its wall and bars nobody there; on posts it stands on the steps and bars the way', () => {
  const line = [[0, 0.9, 0], [4, 2.9, 0]], // prettier-ignore
    borne = new CityFaces(),
    { hand, solids } = layHandRail(borne, { line, wall: [0, 0, 1], off: 0.08 });
  assert.ok(isWhole(borne));
  assert.equal(solids.length, 0);
  for (const end of [hand[0], hand.at(-1)]) assert.ok(Math.abs(end[2] - 0.08) < 1e-9, 'its end meets the wall');
  const free = new CityFaces(),
    made = layHandRail(free, { line, high: 0.9 });
  assert.ok(isWhole(free));
  assert.ok(made.bears.length >= 3);
  assert.ok(Math.min(...heights(free)) < 0.2, 'its posts go down to the foot');
  assert.ok(made.solids.every(({ points, y0, y1 }) => polygonArea(points) > 0 && y1 > y0));
  assert.equal(createPrismField(made.solids).push(2, 0.1, 0.9, 0.3, { x: 2, z: 0.1 }), true);
});

test('a ceiling of coffers has its beams in one plane, its hollows square and all of it within its bounds', () => {
  const faces = new CityFaces().use(SURFACE.render, [0.8, 0.8, 0.8], 0.2),
    { across, along, hollow } = cofferedCeiling(faces, { from: [0, 0], to: [6, 20], y: 9, across: 3, deep: 0.7 });
  assert.equal(across, 3);
  assert.ok(Math.abs(hollow[0] / hollow[1] - 1) < 0.15, `${hollow}`);
  assert.equal(faces.faces, 4 + 3 * (along + 1) + across * along * 5);
  assert.deepEqual([...new Set(heights(faces).map(y => y.toFixed(2)))].sort(), ['9.00', '9.70']);
});

test('a gate of slats bars the way shut and leaves it open when turned', () => {
  const shut = new CityFaces(),
    leaf = o => slatGate(shut, { hinge: [0, 0], way: [1, 0], wide: 1.8, ...o }),
    across = solid => createPrismField([solid]).push(1, 0, 0, 0.3, { x: 1, z: 0 });
  assert.equal(across(leaf()), true);
  const turned = leaf({ open: Math.PI / 2 });
  assert.equal(across(turned), false);
  assert.ok(polygonArea(turned.points) > 0);
  assert.ok(isWhole(shut));
});
