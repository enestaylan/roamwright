import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillGap, footOfDoor, groundThrough, inOneFall, leadToWays, landingsOf } from '../geometry/ground/fitted-ways.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { insidePolygon } from '../math/plane/polygon.js';

const box = (x0, z0, x1, z1) => [
    [x0, z0],
    [x0, z1],
    [x1, z1],
    [x1, z0],
  ],
  south = { nx: 0, nz: 1 };

test('a path leads from a door to the nearest way it comes to without going through a house', () => {
  const ways = [
      {
        line: [
          [-20, 20],
          [40, 20],
        ],
        width: 3,
      },
      {
        line: [
          [6, -10],
          [30, -10],
        ],
        width: 3,
      }, // nearer to the back, behind the house
    ],
    houses = [box(0, 0, 12, 8)],
    { paths, ways: met } = leadToWays({ doors: [{ x: 6, z: 8.05, ...south, width: 2 }], ways, houses });
  assert.deepEqual(paths, [
    {
      line: [
        [6, 8.05],
        [6, 11.05],
        [6, 20],
      ],
      width: 2,
      door: 0,
      way: 0,
    },
  ]);
  assert.deepEqual(met[0].line[1], [6, 20], 'joined there');
  assert.equal(ways[0].line.length, 2, 'the ways given are left as they were');
  const { paths: round } = leadToWays({ doors: [{ x: 6, z: 8.05, ...south }], ways: [ways[1]], houses });
  for (const { line } of round) for (const [x, z] of line) assert.ok(!insidePolygon(houses[0], x, z));
  const twins = leadToWays({ doors: [5.6, 6.4].map(x => ({ x, z: 8.05, ...south, width: 5 })), ways, houses });
  assert.equal(twins.paths.length, 1, 'two doors beside each other share one');
  assert.equal(twins.ways.length, 2);
  assert.equal(leadToWays({ doors: [{ x: 6, z: 19, ...south }], ways, houses }).paths.length, 0, 'it stands on a way already');
  assert.equal(leadToWays({ doors: [{ x: 6, z: 8.05, ...south }], ways, houses, most: 5 }).paths.length, 0, 'none is near');
});

test('one comes out of a door over its paving and its steps to their foot', () => {
  const foot = footOfDoor({ x: 6, z: 8, ...south, width: 2 }, [
    { points: box(3, 8, 9, 10), y: 1 },
    { points: box(3, 10, 9, 12), y: 0.4, width: 6 },
  ]);
  assert.ok(foot.z >= 12 && foot.z < 12.6, String(foot.z));
  assert.deepEqual([foot.width, foot.y], [6, 0.4], 'as broad as the steps, and as high as their foot');
  assert.ok(footOfDoor({ x: 6, z: 8, ...south }, []).out < 0.1);
});

test('steps are as broad as the place between two beds, and keep their breadth at an open side', () => {
  const way = {
      line: [
        [0, 3],
        [0, 5],
      ],
      width: 2,
      count: 4,
    },
    both = fillGap(way, { outlines: [box(-9, 0, -4, 9), box(5, 0, 9, 9)] });
  assert.equal(both.width, 9);
  assert.equal(both.count, 4);
  assert.ok(Math.abs(both.line[0][0] - 0.5) < 1e-9);
  const one = fillGap(way, { outlines: [box(-9, 0, -4, 9)] });
  assert.equal(one.width, 5);
  assert.ok(Math.abs(one.line[0][0] + 1.5) < 1e-9);
});

test('steps meet a level landing at both ends, on land held at points far apart too', () => {
  const flight = { from: [0, 0], to: [0, -2.2], width: 9, y0: 0, y1: -0.93 },
    bare = x => x * 0.1, // the land falls across them
    cell = 2,
    worked = workedHeights({ heightAt: bare, grades: landingsOf([flight], { cell }) }),
    // as a land holds it: between its points, straight
    held = (x, z) => {
      const [i, j] = [Math.floor(x / cell), Math.floor(z / cell)],
        [u, w] = [x / cell - i, z / cell - j],
        at = (a, b) => worked((i + a) * cell, (j + b) * cell);
      return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - w) + (at(0, 1) * (1 - u) + at(1, 1) * u) * w;
    };
  for (const x of [-4.4, 0, 4.4]) {
    assert.ok(Math.abs(held(x, 0.4)) < 0.05, `head at ${x}: ${held(x, 0.4)}`);
    assert.ok(Math.abs(held(x, -2.6) + 0.93) < 0.05, `foot at ${x}: ${held(x, -2.6)}`);
  }
  assert.ok(Math.abs(held(20, 0) - 2) < 1e-6); // far off the land is as it was
});

test('flights that follow one another share one fall, and the ground between them never climbs again', () => {
  // told the wrong way about, on a land with a hump between them; the third lies aside and is no part of the row
  const heightAt = (x, z) => z * 0.1 + (z > -9 && z < -5 ? 0.8 : 0),
    set = [
      { from: [0, 0], to: [0, -3], width: 6, y0: 0, y1: -0.9 },
      { from: [0, -12], to: [0, -9], width: 6, y0: -1.2, y1: -0.3 },
      { from: [30, 0], to: [30, -3], width: 6, y0: 5, y1: 4 },
    ],
    [upper, lower, aside] = inOneFall(set, { heightAt, fall: 0.01 });
  assert.ok(Math.abs(upper.y1 - lower.y1 - 0.06) < 1e-9, `${upper.y1} to ${lower.y1}`); // 6 m on, 1 cm a metre
  assert.ok(Math.abs(upper.y0 - upper.y1 - 0.9) < 1e-9 && Math.abs(lower.y1 - lower.y0 - 0.9) < 1e-9); // each keeps its rise
  assert.deepEqual([lower.from, lower.to], [set[1].from, set[1].to]);
  assert.deepEqual(aside, set[2]);
});

test('a ground through known heights meets them, and runs from one to the other without a hump', () => {
  const heightAt = groundThrough([[0, 0, 2], [20, 0, 0]], { soft: 1 }), // prettier-ignore
    along = Array.from({ length: 21 }, (_, x) => heightAt(x, 0));
  assert.ok(Math.abs(along[0] - 2) < 0.01 && Math.abs(along[20]) < 0.01);
  assert.ok(Math.abs(along[10] - 1) < 1e-9);
  assert.ok(along.every((y, i) => !i || y <= along[i - 1] + 1e-9));
});
