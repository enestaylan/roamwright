// What lies on a shore, and what stands round a middle or beside a way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { bole } from '../geometry/props/growth-parts.js';
import { deadFronds, wrackLine } from '../geometry/props/shore-parts.js';
import { scatteredPlaces } from '../geometry/ground/scattered-places.js';

const cornersOf = builder => {
  const { array } = builder.build().getAttribute('position');
  return Array.from({ length: array.length / 3 }, (_, i) => [...array.slice(i * 3, i * 3 + 3)]);
};

test('a strand of weed keeps to its line, lies on the ground it is told of and faces the sky', () => {
  const weed = new GB(),
    slope = (x, z) => 0.1 * z;
  wrackLine(weed, { lines: [[[-10, 0], [10, 4]]], shells: 0, wide: 0.3, high: 0.05, strays: 0.2, gone: 0, groundAt: slope, seed: 3 }); // prettier-ignore
  const geometry = weed.build(),
    normals = geometry.getAttribute('normal').array;
  for (const [x, y, z] of cornersOf(weed)) {
    assert.ok(Math.abs(z - (0.2 * x + 2)) < 0.8, `strayed to ${x}, ${z}`);
    assert.ok(y - slope(x, z) > -0.03 && y - slope(x, z) < 0.12, 'off the ground');
  }
  let up = 0;
  for (let i = 1; i < normals.length; i += 3) up += normals[i];
  assert.ok(up / (normals.length / 3) > 0.4, 'its faces look down');
  assert.throws(() => wrackLine({}, {}), /lines/);
});

test('shells lie in a strand by the metre, and none from afar', () => {
  const corners = (shells, detail) => {
    const strand = new GB();
    wrackLine(strand, { lines: [[[0, 0], [20, 0]]], gone: 0, shells, detail }); // prettier-ignore
    return strand.p.length;
  };
  assert.ok(corners(1, 1) > corners(0, 1));
  assert.equal(corners(1, 2), corners(0, 2));
});

test('the fronds of a fallen palm hang from its head to the ground, and its trunk is ringed', () => {
  const fronds = new GB(),
    plain = new GB(),
    ringed = new GB();
  deadFronds({ cloth: fronds }, { count: 8, droops: 0.12 });
  const low = Math.min(...cornersOf(fronds).map(([, y]) => y));
  assert.ok(low < -0.1 && low > -0.7, `they reach ${low}`);
  bole({ wood: plain }, { high: 6 });
  bole({ wood: ringed }, { high: 6, scars: 12 });
  assert.ok(ringed.p.length > plain.p.length * 1.5);
});

test('places round a middle keep between the rings, thicker near it, and are drawn anew where one may not be', () => {
  const out = ({ x, z }) => Math.hypot(x - 5, z),
    mean = places => places.reduce((sum, place) => sum + out(place), 0) / places.length,
    round = { x: 5, from: 10, to: 50 },
    even = scatteredPlaces({ count: 400, round }),
    gathered = scatteredPlaces({ count: 400, round: { ...round, towards: 1 } }),
    inland = scatteredPlaces({ count: 400, round, tries: 20, but: x => x > 5 });
  for (const place of [...even, ...gathered]) assert.ok(out(place) >= 10 && out(place) <= 50);
  assert.ok(mean(gathered) < mean(even) - 2);
  assert.equal(inland.length, 400);
  assert.ok(inland.every(({ x }) => x <= 5));
});

test('places beside a way keep to the side and the reach they are told, and none is made without a place', () => {
  const line = [
      [0, 0],
      [0, 100],
    ], // it runs south, so west is to its right
    places = side => scatteredPlaces({ count: 60, beside: { line, from: 4, to: 9, reach: 40, side } });
  for (const { x, z } of places(1)) assert.ok(x <= -4 + 1e-9 && x >= -9 - 1e-9 && z >= 0 && z <= 40.001);
  for (const { x } of places(-1)) assert.ok(x >= 4 - 1e-9);
  assert.ok(places(0).some(({ x }) => x > 0) && places(0).some(({ x }) => x < 0));
  assert.throws(() => scatteredPlaces({ count: 3 }), /round/);
});
