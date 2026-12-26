import assert from 'node:assert/strict';
import test from 'node:test';
import { readMapFeatures } from '../geometry/maps/map-features.js';
import { cleanLine, closeShore, joinLines, uncrossRing } from '../geometry/maps/map-outlines.js';
import { polygonArea } from '../math/plane/polygon.js';
import { ringContains } from '../geometry/ground/path-field.js';
import { createMapProjection } from '../math/plane/map-projection.js';

const square = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

test('repeats and strays are left out of a line', () => {
  assert.deepEqual(cleanLine([...square, [0, 0]], true), { points: square, strays: 0 });
  assert.deepEqual(cleanLine([[0, 0], [NaN, 2], [0, 0.01], null, [5, 5]]), {
    points: [
      [0, 0],
      [5, 5],
    ],
    strays: 2,
  });
});

test('a loop past a crossing is cut off, and a figure of eight says that half of it is lost', () => {
  assert.deepEqual(uncrossRing(square), { ring: square, lost: 0, at: null });
  // the last corner overshoots, so that the way home crosses the first side in a small loop
  const { ring, lost, at } = uncrossRing([
    [0, 0],
    [10, 0],
    [10, 10],
    [1, 10],
    [1, -1],
    [0, -1],
  ]);
  assert.ok(Math.abs(Math.abs(polygonArea(ring)) - 90) < 0.01 && lost < 0.02);
  assert.deepEqual(at, [1, 0]);
  assert.ok(
    uncrossRing([
      [0, 0],
      [10, 10],
      [10, 0],
      [0, 10],
    ]).lost > 0.45,
  );
});

test('a shore in pieces becomes land closed outside the map, with the land on its left', () => {
  // the shore runs west to east with the land to the north, in two pieces given in the wrong order
  const shore = joinLines([
      [
        [50, 60],
        [80, 55],
        [100, 50],
      ],
      [
        [0, 50],
        [30, 45],
        [50.4, 60],
      ],
    ]),
    area = { x0: 0, z0: 0, x1: 100, z1: 100 };
  assert.equal(shore.length, 1);
  const [land, ...others] = closeShore(shore, area);
  assert.equal(others.length, 0);
  assert.ok(ringContains(land, 50, 10) && ringContains(land, 5, 5) && ringContains(land, 95, 5));
  assert.ok(!ringContains(land, 50, 90) && !ringContains(land, 5, 95) && !ringContains(land, 95, 95));
  // the other way round the land lies to the south
  const [turned] = closeShore([shore[0].slice().reverse()], area);
  assert.ok(ringContains(turned, 50, 90) && !ringContains(turned, 50, 10));
});

test('two shores with a strait between them make two lands, and a closed one an island', () => {
  const area = { x0: 0, z0: 0, x1: 100, z1: 100 },
    lands = closeShore(
      [
        [
          [0, 30],
          [100, 30],
        ],
        [
          [100, 70],
          [0, 70],
        ],
        [
          [40, 45],
          [40, 55],
          [60, 55],
          [60, 45],
          [40, 45],
        ],
      ],
      area,
    );
  assert.equal(lands.length, 3);
  const isLand = (x, z) => lands.some(land => ringContains(land, x, z));
  assert.deepEqual([isLand(50, 10), isLand(50, 38), isLand(50, 50), isLand(50, 62), isLand(50, 90)], [true, false, true, false, true]);
});

test('features are sorted by their words, in metres of the world', () => {
  const projection = createMapProjection({ longitude: 3, latitude: 40 }),
    feature = (type, coordinates, properties) => ({ type: 'Feature', geometry: { type, coordinates }, properties }),
    plan = [
      [
        [3, 40],
        [3.0001, 40],
        [3.0001, 40.0001],
        [3, 40],
      ],
    ];
  const { data, unread } = readMapFeatures(
    {
      features: [
        feature('Polygon', plan, { building: 'yes', 'building:levels': '3', height: '9.5 m' }),
        feature('MultiPolygon', [plan, plan], { building: 'church' }),
        feature(
          'LineString',
          [
            [3, 40],
            [3.001, 40],
          ],
          { highway: 'residential', width: '5', bridge: 'yes' },
        ),
        feature(
          'LineString',
          [
            [3, 40],
            [3.001, 40],
          ],
          { natural: 'coastline' },
        ),
        feature(
          'LineString',
          [
            [3, 40],
            [3.001, 40],
          ],
          { waterway: 'river', name: 'Mill Water' },
        ),
        feature('Point', [3.001, 40], { natural: 'tree' }),
        feature('Point', [3.001, 40], { shop: 'bakery' }),
      ],
    },
    { projection },
  );
  assert.equal(unread, 1);
  assert.equal(data.footprints.length, 3);
  assert.deepEqual([data.footprints[0].storeys, data.footprints[0].height, data.footprints[0].kind], [3, 9.5, undefined]);
  assert.equal(data.footprints[2].kind, 'church');
  assert.deepEqual([data.streets[0].kind, data.streets[0].width, data.streets[0].bridge], ['residential', 5, true]);
  assert.equal(data.shores.length, 1);
  assert.equal(data.rivers[0].name, 'Mill Water');
  assert.ok(Math.abs(data.trees[0].x - 85.4) < 0.1 && Math.abs(data.trees[0].z) < 0.01);
});
