import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mouthKerbs, roadsEndingOn } from '../geometry/ground/road-mouths.js';

const avenue = { line: [[-60, 0], [60, 0]], width: 7 }, // prettier-ignore
  isOnRoad = (x, z) => Math.abs(z) < 3.5,
  ends = { line: [[0, 0.4], [0, 40]], width: 5 }, // prettier-ignore
  arrives = { line: [[20, -40], [20, -12], [20, 0]], width: 4 }, // prettier-ignore
  apart = { line: [[30, 8], [30, 40]], width: 5 }; // prettier-ignore

test('a road counts by either of its ends, within reach and where it is asked for', () => {
  const roads = [ends, arrives, apart];
  assert.deepEqual(roadsEndingOn(roads, [avenue]), [ends, arrives]);
  assert.deepEqual(roadsEndingOn(roads, [avenue], { reach: 0.2 }), [arrives]);
  assert.deepEqual(roadsEndingOn(roads, [avenue], { reach: 9 }), roads);
  assert.deepEqual(roadsEndingOn(roads, [avenue], { include: x => x < 10 }), [ends]);
});

test('the kerb is lowered at the mouth of a strip alone, over its whole breadth and in its own paving', () => {
  const paving = { surface: 'asphalt', colour: 0x123456 },
    [one, other, none] = [ends, arrives, apart].map(road => mouthKerbs([road], isOnRoad, { paving }));
  assert.equal(none.length, 0);
  for (const [areas, side, x] of [
    [one, 1, 0],
    [other, -1, 20],
  ]) {
    // prettier-ignore
    assert.ok(areas.length > 0);
    const places = areas.flatMap(({ points, line = [] }) => points ?? line);
    assert.ok(
      places.every(([, z]) => z * side > 2 && z * side < 7),
      'it stays at the kerb',
    );
    assert.ok(places.some(([u]) => u < x - 1.9) && places.some(([u]) => u > x + 1.9));
    assert.ok(areas.some(({ colour }) => colour === 0x123456));
  }
});
