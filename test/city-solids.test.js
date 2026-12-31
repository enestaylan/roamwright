import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { buildHouse } from '../geometry/towns/city-building.js';
import { solidsOfHouse, standingHouse } from '../geometry/towns/city-solids.js';
import { perchesOnRoofs } from '../geometry/towns/roof-perches.js';
import { mulberry32 } from '../math/numbers/random.js';
import { insetPolygon } from '../math/plane/polygon.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { solidUnder } from '../motion/solids/sloped-solid.js';
import { createSpaces } from '../motion/solids/spaces.js';

const BLOCK = [[0, 0], [12, 0], [12, -14], [0, -14]], // prettier-ignore
  CORNER = [[0, 0], [16, 0], [16, -9], [8, -9], [8, -18], [0, -18]], // prettier-ignore
  ROOF = [SURFACE.slate, SURFACE.pantiles, SURFACE.felt];

// The height of the drawn roof at a place, straight down from the sky; its thin things (ridge tiles, wires) are left out.
function drawnRoof({ position, kind }) {
  const faces = [];
  for (let at = 0; at < position.length; at += 12) {
    if (!ROOF.includes(kind[(at / 3) * 4] % SURFACES)) continue; // the rest of the number is its wear
    const [a, b, c, d] = [0, 3, 6, 9].map(k => [...position.subarray(at + k, at + k + 3)]);
    for (const three of [[a, b, c], [b, d, c]]) faces.push(three); // prettier-ignore
  }
  return (x, z) => {
    let top = -Infinity;
    for (const [a, b, c] of faces) {
      const flat = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      if (Math.abs(flat) < 0.02) continue;
      const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / flat,
        v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / flat;
      if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
    }
    return top;
  };
}

for (const [name, footprint, form, sides] of [
  ['hipped', BLOCK, 'hip', ['street', 'street', 'street', 'street']],
  ['hipped against its neighbours', BLOCK, 'hip', ['street', 'party', 'court', 'party']],
  ['hipped round a corner', CORNER, 'hip', undefined],
  ['mansard', BLOCK, 'mansard', ['street', 'party', 'court', 'party']],
  ['gabled', BLOCK, 'gable', ['street', 'party', 'court', 'party']],
  ['flat', BLOCK, 'flat', undefined],
])
  test(`from above every point of a ${name} roof stops a flyer within 5 cm of its tiles`, () => {
    const spec = { footprint, sides, y: 31, height: 13, age: 110, seed: 11, style: { like: 'apartment', roof: form } },
      drawn = drawnRoof(buildHouse(spec).walls),
      spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
      chance = mulberry32(5);
    addHouses(spaces, [standingHouse(spec)]);
    let seen = 0;
    for (let i = 0; i < 500; i++) {
      const [x, z] = [-1 + 18 * chance(), 1 - 20 * chance()],
        tiles = drawn(x, z);
      if (tiles === -Infinity) continue;
      seen++;
      const stops = spaces.overhead.ground(x, z, 200);
      // a chimney, a parapet or a dormer may stand on the tiles; under them nothing is let in
      assert.ok(stops > tiles - 0.05, `at ${x.toFixed(2)}, ${z.toFixed(2)}: tiles at ${tiles.toFixed(2)}, stopped at ${stops.toFixed(2)}`);
      assert.ok(spaces.solids.distance(x, tiles - 0.06, z, 5) <= 0.01, 'and who is under them is in the house');
      if (stops < tiles + 0.05) assert.ok(Math.abs(spaces.solids.distance(x, tiles + 1, z, 5)) <= 1.05);
    }
    assert.ok(seen > 150, `${seen} places on the roof`);
  });

test('most of a pitched roof is as low as it is drawn, and a chimney stands on it', () => {
  const spec = {
      footprint: BLOCK,
      sides: ['street', 'party', 'court', 'party'],
      height: 13,
      age: 110,
      seed: 11,
      style: { like: 'apartment', roof: 'gable' },
    },
    drawn = drawnRoof(buildHouse(spec).walls),
    spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
    over = [];
  addHouses(spaces, solidsOfHouse(spec));
  for (let x = 0.5; x < 12; x += 0.5) for (let z = -13.5; z < 0; z += 0.5) over.push(spaces.overhead.ground(x, z, 200) - drawn(x, z));
  assert.ok(over.filter(high => Math.abs(high) < 0.05).length > over.length * 0.8);
  assert.ok(Math.max(...over) > 0.5);
});

test('a slope is climbed on foot and a wall is not', () => {
  const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
    points = insetPolygon(BLOCK, 0);
  addHouses(spaces, [{ points, y0: 0, y1: 7, over: [{ points, y0: 6.9, slopes: [[0, -0.5, 7], [0, 0.5, 14]] }] }]); // prettier-ignore
  assert.equal(spaces.overhead.wall(6, -2, 6, -2.4, 8), false, 'up the slope');
  assert.equal(spaces.overhead.wall(6, 1, 6, 0.3, 0), true, 'into the wall');
  assert.ok(Math.abs(spaces.overhead.ground(6, -2, 9) - 8) < 1e-9);
  assert.throws(() => solidUnder({ points, y0: 0 }), TypeError);
});

test('birds stand on the ridge of a pitched roof and along the edge of a flat one, not in the air nor in the tiles', () => {
  for (const roof of ['hip', 'flat', 'mansard']) {
    const house = { footprint: BLOCK, y: 4, height: 13, age: 110, seed: 11, style: { like: 'apartment', roof } },
      spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 });
    addHouses(spaces, [standingHouse(house)]);
    const places = perchesOnRoofs([house], { often: 1, together: 9 });
    assert.ok(places.length > 0, roof);
    for (const { x, y, z } of places) {
      assert.ok(Math.abs(spaces.overhead.ground(x, z, 99) - y) < 1e-6, `${roof}: at ${y}`);
      assert.ok(y > 16.9, `${roof}: ${y}`);
    }
  }
});
