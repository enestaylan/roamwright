import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mouthKerbs, roadsEndingOn, mouthFinishes } from '../geometry/ground/road-mouths.js';
import { insidePolygon } from '../math/plane/polygon.js';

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

test('where the kerb bends away from a broad mouth the low end reaches back to it, and no strip of the pavement stays between', () => {
  const kerb = x => (Math.abs(x) < 1 ? 3.5 : 3.5 - (Math.abs(x) - 1)),
    bent = (x, z) => z < kerb(x),
    drive = { line: [[0, 0], [0, 12]], width: 6 }, // prettier-ignore
    isLowered = (areas, x, z) => areas.some(({ points, meet }) => points && !meet && insidePolygon(points, x, z)),
    strip = [-2.8, 2.8].map(x => [x, kerb(x) + 0.1]);
  for (const [back, there] of [[1, false], [3, true]]) // prettier-ignore
    for (const [x, z] of strip) assert.equal(isLowered(mouthKerbs([drive], bent, { back }), x, z), there, [back, x].join());
});

test('a drive is finished out to the corners of its mouth, over what lies between the verges', () => {
  const street = { line: Array.from({ length: 41 }, (_, i) => [i * 5, 0]), width: 6 },
    drive = { line: [[100, 0], [100, 40]], width: 5, way: 7 }, // prettier-ignore
    areas = mouthFinishes([drive], [street], {
      stuffOf: ({ way }) => ({ colour: way }),
      between: { colour: 1 },
      wide: 20,
      deep: 10,
      round: 8,
    });
  assert.deepEqual(areas.map(({ colour }) => colour), [1, 7, 7]); // prettier-ignore
  assert.equal(areas[0].width, 26);
  assert.deepEqual([areas[0].line[0][0], areas[0].line.at(-1)[0]], [85, 115]);
  assert.ok(areas[2].points.every(([x, z]) => Math.abs(Math.hypot(x - 100, z) - 10.5) < 0.2));
});
