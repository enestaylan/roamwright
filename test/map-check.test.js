import assert from 'node:assert/strict';
import test from 'node:test';
import { mendMapData } from '../geometry/maps/map-check.js';

// A slope that falls from 30 m in the north to the sea in the south, a river down its middle.
const heights = {
    values: Array.from({ length: 121 }, (_, k) => 30 - 3 * Math.floor(k / 11)),
    columns: 11,
    rows: 11,
    x0: 0,
    z0: 0,
    spacing: 40,
  },
  shores = [
    [
      [0, 350],
      [200, 340],
      [400, 350],
    ],
  ],
  rivers = [
    {
      line: [
        [200, 0],
        [210, 200],
        [200, 370],
      ],
      width: 12,
    },
  ],
  house = (x, z, size = 8) => ({
    outline: [
      [x, z],
      [x + size, z],
      [x + size, z + size],
      [x, z + size],
    ],
  });
const kinds = faults =>
  faults.map(
    fault =>
      `${fault.part} ${fault.index} ${fault.kind} ${fault.mended ? 'mended' : fault.kind === 'house-on-street' ? 'left as it is' : 'left out'}`,
  );

test('sound data has nothing to tell and comes back with every list', () => {
  const { data, faults } = mendMapData({ heights, shores, rivers, footprints: [house(100, 100)], trees: [{ x: 50, z: 50 }] });
  assert.deepEqual(faults, []);
  assert.equal(data.coast.length, 1);
  assert.equal(data.rivers[0].into, 'sea');
  assert.equal(data.footprints.length + data.trees.length, 2);
  assert.deepEqual(data.quays, []);
});

test('faults in the data are told, mended where that is safe and left out where it is not', () => {
  const { data, faults } = mendMapData({
    heights,
    shores,
    rivers: [
      { ...rivers[0], line: rivers[0].line.slice().reverse() },
      {
        line: [
          [320, 40],
          [320, 300],
        ],
      },
      { line: [[90, 90]] },
    ],
    streets: [
      {
        line: [
          [20, 104],
          [NaN, 104],
          [380, 104],
        ],
      },
    ],
    footprints: [
      house(100, 100),
      house(100, 100),
      house(206, 200),
      house(211, 150),
      house(100, 380),
      {
        outline: [
          [50, 50],
          [60, 60],
          [60, 50],
          [50, 60],
        ],
      },
      house(60, 200, 1),
      house(900, 100),
    ],
    trees: [
      { x: 104, z: 104 },
      { x: 60, z: 100 },
      { x: undefined, z: 3 },
    ],
  });
  assert.deepEqual(kinds(faults), [
    'rivers 0 river-uphill mended',
    'rivers 1 river-ends-short mended',
    'rivers 2 line-empty left out',
    'streets 0 stray-points mended',
    'footprints 0 house-on-street left as it is',
    'footprints 1 house-twice left out',
    'footprints 2 house-in-water left out',
    'footprints 3 house-in-water mended',
    'footprints 4 house-in-water left out',
    'footprints 5 outline-crosses left out',
    'footprints 6 house-tiny left out',
    'footprints 7 house-outside left out',
    'trees 0 stray-points mended',
    'trees 0 tree-misplaced mended',
  ]);
  assert.deepEqual(data.rivers[0].line[0], [200, 0], 'the river runs down');
  assert.equal(data.rivers[1].into, 'sea');
  assert.ok(data.rivers[1].line.at(-1)[1] > 340);
  assert.equal(data.footprints.length, 2);
  assert.deepEqual(data.footprints[0].outline, house(100, 100).outline, 'the house on the street is told and kept');
  assert.ok(Math.min(...data.footprints[1].outline.map(([x]) => x)) > 214, 'the house by the river stands farther from it');
  assert.equal(data.trees.length, 1);
  for (const fault of faults) assert.match(fault.text, /\.$/);
});
