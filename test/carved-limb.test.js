/** A limb of carved stone keeps the line and the breadth it is told, its fellow is its mirror, and a tilled bed lies where its walls end. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { carvedLimb } from '../geometry/towns/carved-parts.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { tilledGround } from '../geometry/towns/yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const cornersOf = ({ p }) => Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3));

test('a horn goes from its foot to a point, and has its fellow on the other side', () => {
  const kit = houses.kitNew(),
    line = [
      [0.4, 0, 0, 0.3],
      [1, 0.5, 0, 0.2],
      [1.2, 1.4, 0.3, 0],
    ],
    made = carvedLimb(houses.site(kit, { seed: 2 }), { line, pair: true, stuff: 'rubble' }),
    corners = cornersOf(kit.rubble);
  assert.equal(kit.stone.p.length, 0, 'into the stuff it is told');
  assert.deepEqual(
    made.map(({ end }) => end.at.elements.slice(12, 15).map(value => +value.toFixed(4))),
    [
      [1.2, 1.4, 0.3],
      [-1.2, 1.4, 0.3],
    ],
  );
  const highest = corners.reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(Math.abs(highest[1] - 1.4) < 1e-6, 'it closes at its last point');
  const reach = side => Math.max(...corners.map(([x]) => x * side));
  assert.ok(Math.abs(reach(1) - reach(-1)) < 1e-6);
});

test('tilled earth covers the bed it is told, and no more', () => {
  const kit = houses.kitNew();
  tilledGround(houses.site(kit, { seed: 2 }), { aside: 10, up: 0.4, wide: 6, deep: 3 });
  const corners = cornersOf(kit.stain),
    span = axis => [Math.min(...corners.map(c => c[axis])), Math.max(...corners.map(c => c[axis]))];
  assert.deepEqual(span(0), [7, 13]);
  assert.deepEqual(span(2), [-1.5, 1.5]);
});

test('a limb told only its points is as thick as it is told all along', () => {
  const kit = houses.kitNew(),
    line = [[0, 0, 0], [0, 0, 1]]; // prettier-ignore
  carvedLimb(houses.site(kit, {}), { line, thick: 0.2, sides: 8, stuff: 'rubble' });
  const { p } = kit.rubble;
  let most = 0;
  for (let i = 0; i < p.length; i += 3) most = Math.max(most, Math.abs(p[i]));
  assert.ok(Math.abs(most - 0.1) < 1e-6, `${most}`);
});
