// A junction's corners are rounded where kerbs meet, at the size the land beside them has room for, and its islands are found.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { junctionKerbs, trafficIslands } from '../geometry/ground/junction-kerbs.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { nearestOnLine } from '../math/plane/along-line.js';

const box = { x0: -70, z0: -70, size: 140 },
  main = { width: 7, line: [[-60, 0], [60, 0]] }, // prettier-ignore
  side = { width: 6, line: [[0, 60], [0, 0]] }, // prettier-ignore
  slip = { width: 4.8, line: [[0, 40], [2, 26], [6, 17], [12, 9], [20, 3], [34, 0]] }, // prettier-ignore
  asphalt = {
    surface: 'asphalt',
    colour: 0x888888,
    rise: -0.13,
    group: 'road',
    edge: { width: 0.18, surface: 'granite', colour: 0xaaaaaa },
  },
  near = (a, b, give = 0.01) => assert.ok(Math.abs(a - b) < give, `${a} is not ${b}`),
  offKerbs = (roads, x, z) => Math.min(...roads.map(({ line, width }) => nearestOnLine(line, x, z).away - width / 2));

test('a side street gets two sweeps of the size asked for, that touch both kerbs', () => {
  const corners = junctionKerbs([main, side], box, { corner: 8 }).sort((a, b) => a.x - b.x);
  assert.equal(corners.length, 2);
  for (const [i, { x, z, radius, isNose, ahead }] of corners.entries()) {
    near(radius, 8);
    near(x, (i ? 1 : -1) * 11);
    near(z, 11.5);
    near(Math.hypot(...ahead), 1);
    assert.equal(isNose, false);
  }
});

test('what is paved leaves no kerb across the mouth and no land in the corner', () => {
  const roads = [main, side],
    ground = layGround({
      heightAt: () => 0,
      rect: { x0: -40, z0: -40, x1: 40, z1: 40 },
      areas: [...junctionKerbs(roads, box), ...roads].map(({ line, width, points }) => ({
        ...asphalt,
        ...(points ? { points } : { line, width }),
      })),
      base: { surface: 'grass', colour: 0x557733 },
    });
  for (let x = 0; x < 5; x += 0.25) assert.equal(ground.surfaceAt(x, 5.1), 'asphalt', `${x}`);
  assert.equal(ground.surfaceAt(8, 7), 'grass');
  assert.equal(ground.surfaceAt(3.4, 20), 'grass');
});

test('two roads that cross make four corners, and a bend or a road that goes on makes none', () => {
  assert.equal(junctionKerbs([main, { width: 6, line: [[0, -60], [0, 60]] }], box).length, 4); // prettier-ignore
  assert.equal(junctionKerbs([{ width: 6, line: [[-50, 0], [0, 0]] }, { width: 6, line: [[0, 0], [50, 2]] }], box).length, 0); // prettier-ignore
  assert.equal(junctionKerbs([main, { width: 7, line: [[-60, 8], [60, 8]] }], box).length, 0); // prettier-ignore
});

test('the median between two carriageways ends in small noses on either side of a gap', () => {
  const back = { width: 7, line: [[60, 9.4], [-60, 9.4]] }, // prettier-ignore
    link = { width: 6, line: [[0, 0], [0, 9.4]] }, // prettier-ignore
    corners = junctionKerbs([main, back, link], box);
  assert.equal(corners.length, 4);
  for (const { radius, isNose, z } of corners) {
    assert.ok(isNose);
    near(radius, 0.6, 0.02);
    assert.ok(z > 3.5 && z < 5.9);
  }
});

test('a slip lane leaves an island with three noses, open land keeps its sweeps', () => {
  const roads = [main, side, slip],
    islands = trafficIslands(roads, box),
    corners = junctionKerbs(roads, box);
  assert.equal(islands.length, 1);
  const [{ x, z, depth, points }] = islands;
  assert.ok(x > 3 && z > 3.5 && x < 20 && z < 26);
  assert.ok(depth > 1 && depth < 6, `${depth}`);
  assert.ok(points.every(([u, v]) => Math.abs(offKerbs(roads, u, v) + 0.35) < 0.8));
  assert.equal(corners.filter(({ isNose }) => isNose).length, 3);
  // the lane leaves the side street almost straight on, so that kerb has no corner
  assert.equal(corners.filter(({ isNose }) => !isNose).length, 2);
});

test('a ring of roads encloses its land, and is no island itself', () => {
  const ring = { width: 6, line: Array.from({ length: 41 }, (_, i) => [Math.cos(i * Math.PI / 20) * 15, Math.sin(i * Math.PI / 20) * 15]) }, // prettier-ignore
    islands = trafficIslands([ring], box);
  assert.equal(islands.length, 1);
  near(islands[0].depth, 12, 0.6);
});

test('a road of one point is a round place, and only its rim meets the kerbs of the others', () => {
  const corners = junctionKerbs([main, { width: 20, line: [[0, 0]] }], box, { corner: 2, open: 2 }); // prettier-ignore
  assert.equal(corners.length, 4);
  for (const { x, z } of corners) assert.ok(Math.hypot(x, z) > 10 && Math.abs(z) > 3.5);
});

test('a large island keeps its small noses where more open land is asked for', () => {
  const far = { width: 4, line: [[0, 60], [55, 0]] }, // prettier-ignore
    noses = open =>
      junctionKerbs([main, side, far], box, { corner: 5, open }).filter(({ isNose, x, z }) => isNose && x > 0 && z > 0 && x + z < 60)
        .length;
  assert.equal(noses(5), 0);
  assert.equal(noses(20), 3);
});
