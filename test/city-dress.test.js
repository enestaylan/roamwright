import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeBays } from '../geometry/towns/city-bays.js';
import { buildHouse } from '../geometry/towns/city-building.js';
import { hippedSlopes } from '../geometry/towns/city-roof-hipped.js';
import { CITY_STYLES, pickStyle } from '../geometry/towns/city-styles.js';
import { textWidth, writeText } from '../geometry/towns/sign-letters.js';
import { mulberry32 } from '../math/numbers/random.js';
import { polygonArea } from '../math/plane/polygon.js';

const PLOT = [
  [0, 0],
  [12, 0],
  [12, -14],
  [0, -14],
];
const HOLLOW = [
  [0, 0],
  [14, 0],
  [14, -15],
  [8, -15],
  [8, -7],
  [0, -7],
];
const area = points => Math.abs(polygonArea(points));
const spec = (style, more) => ({
  footprint: PLOT,
  sides: ['street', 'party', 'court', 'street'],
  height: 19,
  seed: 8,
  ...more,
  style: { like: 'apartment', ...style },
});
const reach = ({ position }, axis, most = 1) => {
  let end = -Infinity;
  for (let i = axis; i < position.length; i += 3) end = Math.max(end, position[i] * most);
  return end;
};

test('the slopes of a hipped roof and its flat top cover the house to its eaves once, and meet', () => {
  for (const [open, slope] of [
    [[true, true, true, true], 0.5],
    [[true, false, true, false], 0.5],
    [[true, true, false, true], 0.9],
  ]) {
    const { slopes, flat, edge } = hippedSlopes(PLOT, open, slope),
      laid = slopes.reduce((sum, { points }) => sum + area(points), flat ? area(flat) : 0);
    assert.ok(Math.abs(laid - area(edge)) < 0.01, `${laid} m2 of ${area(edge)}`);
    assert.equal(slopes.length, open.filter(Boolean).length);
    // a corner that two slopes share has one height
    const heights = new Map();
    for (const { points } of slopes)
      for (const [x, z, height] of points) {
        const key = x.toFixed(2) + ',' + z.toFixed(2);
        assert.ok(Math.abs((heights.get(key) ?? height) - height) < 0.01, `a step at ${key}`);
        heights.set(key, height);
      }
  }
});

test('any outline takes a hipped roof, at every level', () => {
  for (const footprint of [PLOT, HOLLOW, [...PLOT.slice(0, 2), [13, -9], [6, -16], [0, -12]]])
    for (const level of [0, 1, 2]) {
      const { walls } = buildHouse(spec({ roof: 'hip' }, { footprint, sides: footprint.map((_, i) => (i === 1 ? 'party' : 'street')) }), {
        level,
      });
      assert.ok(walls.position.every(Number.isFinite));
      assert.ok(reach(walls, 1) > 20, 'no roof over the walls');
    }
});

test('bays stand where the style puts them and leave a window free beside them', () => {
  const bays = (own, count, storeys = 4) =>
    placeBays({ style: { bays: own }, dress: { seed: 4, has: { oriels: true } } }, count, storeys).map(({ first, windows, from, to }) => [
      first,
      windows,
      from,
      to,
    ]);
  assert.deepEqual(bays({ at: 'middle', windows: [3] }, 5), [[1, 3, 0, 4]]);
  assert.deepEqual(bays({ at: 'ends', windows: [1], from: 1, short: 1 }, 5), [
    [0, 1, 1, 3],
    [4, 1, 1, 3],
  ]);
  assert.deepEqual(bays({ at: 'middle', windows: [3] }, 1), []);
  for (const [first, windows] of bays({ at: 'every', windows: [2] }, 9)) assert.ok(first >= 1 && first + windows <= 9);
});

test('a bay stands out by its depth, with panes of its own', () => {
  const plain = buildHouse(spec({ extras: {}, roof: 'flat' })),
    deep = buildHouse(spec({ extras: { oriels: 1 }, roof: 'flat', bays: { windows: [2], at: 'middle', depth: 1.4, foot: 'brackets' } }));
  assert.ok(reach(deep.walls, 2) > 1.35 && reach(deep.walls, 2) > reach(plain.walls, 2) + 0.2);
  assert.ok(deep.glass.faces > plain.glass.faces);
});

test('a front too narrow for a balcony gets none, and one too narrow for a window none either', () => {
  for (const wide of [0.6, 1, 1.6, 2.4]) {
    const footprint = [
        [0, 0],
        [wide, 0],
        [10, -8],
        [-6, -8],
      ],
      { walls, glass } = buildHouse(
        spec(
          { extras: { balconies: 1, oriels: 1 }, grounds: [['home', 1]] },
          { footprint, sides: ['street', 'street', 'court', 'street'] },
        ),
      );
    for (const { position } of [walls, glass]) assert.ok(position.every(Number.isFinite), `${wide} m`);
  }
});

test('a way of building that waits to be named is never drawn by lot', () => {
  const random = mulberry32(3);
  assert.ok(CITY_STYLES.apartment.asked);
  for (let i = 0; i < 400; i++)
    assert.notEqual(pickStyle({ use: i % 2 ? 'home' : 'shop', age: 95 + (i % 50), height: 10 + (i % 18) }, random), 'apartment');
});

test('letters take the marks of other tongues over and under them', () => {
  for (const letter of 'ÇĞİÖŞÜÉÈÊÑÅŽ') {
    const plain = letter.normalize('NFD')[0];
    assert.ok(writeText(letter).length > writeText(plain).length, letter);
    assert.equal(textWidth(letter), textWidth(plain));
    const heights = writeText(letter).flat().map(([, y]) => y); // prettier-ignore
    assert.ok(Math.max(...heights) < 1.35 && Math.min(...heights) > -0.32, letter);
  }
  assert.throws(() => writeText('Ø'), RangeError);
});

test('from below no corner of the eaves is open to the sky', () => {
  const footprint = [[0, 0], [12, 0], [12, -10], [0, -10]], // prettier-ignore
    { walls } = buildHouse({ footprint, height: 9, seed: 3, style: { like: 'apartment', roof: 'hip' } }),
    boards = [];
  for (let i = 0; i < walls.position.length / 3; i += 4) {
    const corners = [0, 1, 2, 3].map(k => [...walls.position.subarray((i + k) * 3, (i + k) * 3 + 3)]);
    if (walls.normal[i * 4 + 1] < -100 && corners.every(([, y]) => Math.abs(y - 8.94) < 0.02)) boards.push(corners);
  }
  // each corner of the eaves is the corner of a board of both its sides
  for (const x of [-0.6, 12.6])
    for (const z of [0.6, -10.6]) {
      const meet = boards.filter(corners => corners.some(corner => Math.hypot(corner[0] - x, corner[2] - z) < 0.06));
      assert.equal(meet.length, 2, `at ${x}, ${z}`);
    }
});
