/** What children play on: a frame whose decks one reaches and stands on, a toy house, and the park they stand in. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildPlayFrame, buildToyHouse } from '../geometry/towns/play-frame.js';
import { buildPlayYard, playYardLand } from '../geometry/towns/play-yard.js';
import { insidePolygon } from '../math/plane/polygon.js';

const boundsOf = faces => {
  const { position } = faces.parts();
  const axis = k => Array.from(position).filter((_, i) => i % 3 === k);
  return [0, 1, 2].map(k => [Math.min(...axis(k)), Math.max(...axis(k))]);
};

test('a frame stands where it is put, turned as told, with a deck to stand on in each tower', () => {
  const run = more => buildPlayFrame(new CityFaces(), { at: [10, 5], turn: Math.PI / 2, y: 2, bridge: 3, ...more }),
    decks = run().solids.filter(({ floor }) => floor);
  assert.equal(decks.length, 2);
  assert.ok(decks.every(({ y1 }) => Math.abs(y1 - 3.15) < 1e-9));
  assert.ok(insidePolygon(decks[0].points, 10, 5) && insidePolygon(decks[1].points, 10, 8)); // a quarter turn from x is z
  assert.equal(run({ bridge: 0 }).solids.filter(({ floor }) => floor).length, 1);
  assert.equal(run().panels.length, 2);
  assert.throws(() => run({ sides: ['rope'] }), /no way up|"rope"/);
});

test('its slide and its net come down to the ground, and nothing of it hangs under its posts', () => {
  const faces = new CityFaces();
  buildPlayFrame(faces, { at: [0, 0], bridge: 0, sides: ['ladder', 'net'] });
  const [[x0, x1], [y0, y1], [, z1]] = boundsOf(faces);
  assert.ok(x1 > 2.5 && x0 < -0.9 && z1 > 2); // slide, ladder, net
  assert.ok(y0 >= -0.41 && y1 < 2.6);
});

test('a toy house is no larger than told but for its eaves', () => {
  const faces = new CityFaces(),
    { solids } = buildToyHouse(faces, { at: [3, 3], y: 1, wide: 1.4, deep: 1.2, high: 1.2 }),
    [[x0, x1], [, y1]] = boundsOf(faces);
  assert.ok(x0 > 2.1 && x1 < 3.9 && y1 < 2.8 && y1 > 2.5);
  assert.ok(insidePolygon(solids[0].points, 3, 3) && !insidePolygon(solids[0].points, 4, 3));
});

test('a park has its floors at their levels, and is shut but for its gate', () => {
  const square = [[0, 0], [12, 0], [12, 9], [0, 9]], // prettier-ignore
    yard = {
      y: 2,
      floors: [{ points: square, fall: 0.5, surface: 'unpaved', colour: 0xc3b394 }],
      fence: { line: square, gates: [{ at: 4, width: 1.5, open: 1.5 }] },
      walls: [{ line: [[2, 2], [5, 2]], colour: 0xffffff, high: [1, 0.5] }], // prettier-ignore
      frames: [{ at: [6, 5], bridge: 0 }],
      things: [{ kind: 'bench', at: [9, 7] }],
    },
    { grades, areas } = playYardLand(yard),
    { solids } = buildPlayYard(new CityFaces(), yard, { groundAt: () => 1.5 }),
    isBarred = (x, z) => solids.some(({ points }) => insidePolygon(points, x, z));
  assert.equal(grades[0].y, 1.5);
  assert.ok(areas.length === 1 && !('fall' in areas[0]));
  assert.ok(isBarred(2, 0) && !isBarred(4.8, 0) && isBarred(3, 2));
});
