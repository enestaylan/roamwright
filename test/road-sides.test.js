// What a road has on it and along its kerb: lines and pavements that follow the kerb, arrows, humps and bays kept for the disabled, and lines with fewer points.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carPark } from '../geometry/ground/car-park.js';
import { besideLine, dressKerbs, stretchesAlike } from '../geometry/ground/kerb-side.js';
import { markSeed, roadMarks } from '../geometry/ground/road-marks.js';
import { roadSurface } from '../geometry/ground/road-surface.js';
import { ROAD_PAINT, disabledBay, hatchedCorner, roadArrow, roadHump } from '../geometry/ground/road-symbols.js';
import { besideWay, nearestOnWays, roomNear } from '../geometry/towns/way-places.js';
import { leanLine } from '../math/plane/lean-line.js';

const roads = [
  { line: [[-60, 0], [60, 0]], width: 7 }, // prettier-ignore
  { line: [[0, 0], [0, 50]], width: 6 }, // prettier-ignore
];
const placesOf = areas => areas.flatMap(({ line, points }) => line ?? points);

test('a line keeps its ends and its bends, and loses what lies on it', () => {
  const straight = Array.from({ length: 30 }, (_, i) => [i, i % 2 ? 0.01 : 0]);
  assert.deepEqual(leanLine(straight, 0.05), [straight[0], straight.at(-1)]);
  const bent = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]]; // prettier-ignore
  assert.deepEqual(leanLine(bent, 0.05), [[0, 0], [10, 0], [10, 10]]); // prettier-ignore
});

test('the paint lies on the road inside the kerb, the pavement behind it', () => {
  const { kerbs } = roadSurface({ roads }),
    { marks, walks } = dressKerbs({
      kerbs,
      roads,
      lookOf: () => ({ paint: { width: 0.15 }, walk: { width: 1.8, surface: 'flags', colour: 0x9a948b } }),
    });
  assert.ok(marks.length && walks.length);
  const isWest = ([x, z]) => x > -50 && x < -15 && z < 0; // beside the long road, far from the junction
  const paint = placesOf(marks).filter(isWest),
    walk = walks.filter(({ line }) => line.some(isWest));
  assert.ok(
    paint.every(([, z]) => z > -3.5 && z < -3),
    'on the asphalt',
  );
  for (const { line, width } of walk) for (const [, z] of line.filter(isWest)) assert.ok(z + width / 2 < -3.4 && z - width / 2 > -5.6);
});

test('grit lies at the foot of the kerb, between it and the paint, and slabs run along it', () => {
  const one = roads.slice(0, 1),
    { kerbs } = roadSurface({ roads: one }),
    { marks, walks } = dressKerbs({
      ...{ kerbs, roads: one },
      lookOf: () => ({ gutter: { width: 0.2, colour: 0xc2b69d }, walk: { width: 1.8, surface: 'flags', colour: 0x9a948b } }),
    }),
    grit = placesOf(marks).filter(([x, z]) => Math.abs(x) < 50 && z < 0);
  assert.ok(grit.length);
  // its middle lies its own half and the stone's half from the kerb's line
  assert.ok(grit.every(([, z]) => Math.abs(z + 3.5 - 0.19) < 0.05));
  assert.ok(marks.every(({ colour }) => colour === 0xc2b69d));
  assert.ok(walks.every(({ follows }) => follows));
});

test('a kerb has what its own side of the road has, and none where the pavement has no room', () => {
  const { kerbs } = roadSurface({ roads: roads.slice(0, 1) }),
    walk = { walk: { width: 1.5, surface: 'flags', colour: 0x9a948b } },
    lookOf = (_, side) => (side > 0 ? walk : null),
    { walks, marks } = dressKerbs({ kerbs, roads: roads.slice(0, 1), lookOf });
  assert.equal(marks.length, 0);
  assert.ok(
    walks.length &&
      placesOf(walks)
        .filter(([x]) => Math.abs(x) < 55)
        .every(([, z]) => z > 0),
  );
  const none = dressKerbs({ kerbs, roads: roads.slice(0, 1), lookOf, isOpen: () => false });
  assert.equal(none.walks.length, 0);
});

test('the end of a side street cannot take a piece of the pavement opposite it', () => {
  const main = {
      width: 6,
      line: [
        [-15, 0],
        [15, 0],
      ],
    },
    spur = {
      width: 6,
      line: [
        [0, -0.08],
        [0, 15],
      ],
    },
    kerbs = [
      [
        [11.25, -3],
        [-11.25, -3],
        [-11.25, 20],
        [11.25, 20],
      ],
    ],
    paved = { walk: { surface: 'flags', width: 1.5 } },
    { walks } = dressKerbs({ kerbs, roads: [spur, main], lookOf: road => (road === main ? paved : null) });
  assert.ok(walks.some(({ line }) => line.some(([x]) => x < -10) && line.some(([x]) => x > 10)));
});

test('a strip along a pavement lies in its middle', () => {
  const one = roads.slice(0, 1),
    { kerbs } = roadSurface({ roads: one }),
    strip = { width: 0.3, surface: 'flags', colour: 0xa99b6a },
    walk = { width: 1.8, surface: 'flags', colour: 0x9a948b, strip },
    { walks } = dressKerbs({ kerbs, roads: one, lookOf: () => ({ walk }) });
  const [rows, whole] = [walks.filter(({ colour }) => colour === strip.colour), walks.filter(({ colour }) => colour === walk.colour)];
  assert.equal(rows.length, whole.length);
  assert.ok(rows.every(({ width }) => width === 0.3));
});

test('a closed line of one kind is one stretch, and of two begins where they change', () => {
  const ring = [[0, 0], [20, 0], [20, 20], [0, 20]], // prettier-ignore
    kind = {},
    other = {},
    [whole] = stretchesAlike(ring, () => kind, { closed: true });
  assert.ok(whole.closed);
  assert.deepEqual(whole.line[0], whole.line.at(-1));
  const parts = stretchesAlike(ring, (x, z) => (z < 10 ? kind : other), { closed: true });
  assert.equal(parts.length, 2);
  assert.deepEqual(new Set(parts.map(each => each.kind)), new Set([kind, other]));
  assert.equal(stretchesAlike(ring, () => null, { closed: true }).length, 0);
});

test('a line beside another lies on its right', () => {
  assert.deepEqual(besideLine([[0, 0], [10, 0]], 2).map(([, z]) => Math.round(z)), [2, 2]); // prettier-ignore
});

test('a mark tells how bright the road under it is only where that is told', () => {
  const row = { line: [[0, 0], [9, 0]] }; // prettier-ignore
  assert.equal(roadMarks([row])[0].seed, undefined);
  assert.equal(roadMarks([{ ...row, under: 0.4 }])[0].seed, markSeed(0.4));
  assert.deepEqual([markSeed(0), markSeed(0.4), markSeed(1)], [1, 100, 250]);
});

test('an arrow points where it is told, and turns to the side it is told', () => {
  const [ahead] = roadArrow({ at: [0, 0], way: [1, 0], long: 3 });
  const tip = ahead.points.reduce((a, b) => (b[0] > a[0] ? b : a));
  assert.deepEqual(tip.map(v => +v.toFixed(6) + 0), [1.5, 0]); // prettier-ignore
  const side = turn =>
    roadArrow({ at: [0, 0], way: [1, 0], turn })[0].points.reduce((most, [, z]) => (Math.abs(z) > Math.abs(most) ? z : most), 0);
  assert.ok(side(1) > 0.5 && side(-1) < -0.5);
});

test('a hump goes from kerb to kerb, in both its paints', () => {
  for (const form of ['dashes', 'stripes']) {
    const areas = roadHump({ from: [0, -3], to: [0, 3], form });
    assert.ok(areas.length > 4, form);
    assert.ok(placesOf(areas).every(([x, z]) => Math.abs(x) < 1.3 && Math.abs(z) < 3.2));
  }
  assert.equal(new Set(roadHump({ from: [0, -3], to: [0, 3] }).map(({ colour }) => colour)).size, 2);
});

test('hatching stays within its outline', () => {
  const areas = hatchedCorner({ points: [[0, 0], [6, 0], [6, 4], [0, 4]] }); // prettier-ignore
  assert.ok(areas.length > 5);
  assert.ok(placesOf(areas).every(([x, z]) => x > -0.2 && x < 6.2 && z > -0.2 && z < 4.2));
});

test('a kept bay is blue with its sign, and a lot has arrows in its aisle by turns', () => {
  assert.ok(disabledBay({ x: 0, z: 0, way: [0, 1] }).some(({ colour }) => colour === ROAD_PAINT.blue));
  const points = [[0, 0], [60, 0], [60, 17], [0, 17]], // prettier-ignore
    plain = carPark({ points }),
    lot = carPark({ points, arrows: 12, isKept: ({ x }) => x < 5 });
  assert.ok(plain.bays.every(bay => !('isKept' in bay)));
  assert.equal(plain.bays.length, lot.bays.length);
  const kept = lot.bays.filter(({ isKept }) => isKept);
  assert.ok(kept.length && kept.every(({ x }) => x < 5));
  const count = colour => lot.marks.filter(mark => mark.colour === colour).length;
  assert.equal(count(ROAD_PAINT.blue), kept.length);
  assert.ok(count(ROAD_PAINT.yellow) >= 4);
});

test('a place beside a road lies behind its kerb on its own side, and looks at the road', () => {
  const ways = [{ line: [[0, 0], [80, 0]], width: 7 }, { line: [[0, 60], [80, 60]], width: 6 }], // prettier-ignore
    spot = besideWay(ways, [30, 9], { back: 3 });
  assert.deepEqual([spot.x, spot.z], [30, 6.5]);
  assert.deepEqual(
    [-spot.az, spot.ax].map(v => Math.round(v) + 0),
    [0, -1],
  );
  assert.equal(besideWay(ways, [30, -9], { back: 3 }).z, -6.5);
  assert.equal(besideWay(ways, [30, 30], { reach: 5 }), null);
  // where the asphalt is broader than the road says, the kerb is looked for
  const flared = besideWay(ways, [30, 9], { back: 1, isOnRoad: (x, z) => Math.abs(z) < 5 });
  assert.ok(Math.abs(flared.z - 6) < 0.15);
  assert.equal(nearestOnWays(ways, [10, 58], 6).road, ways[1]);
});

test('the nearest room round a place is found, and none where there is none', () => {
  const [x, z] = roomNear([0, 0], (px, pz) => px > 2, 5);
  assert.ok(x > 2 && Math.hypot(x, z) <= 2.6);
  assert.equal(
    roomNear([0, 0], () => false),
    null,
  );
});
