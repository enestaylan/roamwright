// Roads as one sheet with round corners and one kerb round it, and what keeps off them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besideRoads, movedOffRoads, stopsAtKerbs, wholeBeside } from '../geometry/ground/beside-roads.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { flightsBeside } from '../geometry/ground/outdoor-flight.js';
import { cornerOf, coveredBy, roadSurface } from '../geometry/ground/road-surface.js';
import { bendOf, chainRoads, roundCorners, smoothRoads } from '../geometry/ground/smooth-roads.js';
import { partsWithin, squaresWithin } from '../math/plane/polygon-cut.js';
import { polygonArea } from '../math/plane/polygon.js';
import { easedKerb } from '../geometry/ground/eased-kerb.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`),
  sum = parts => parts.reduce((whole, part) => whole + polygonArea(part), 0),
  turns = (line, closed) =>
    line.map((point, i) => {
      if (!closed && (!i || i === line.length - 1)) return 0;
      const [a, b] = [line.at(i - 1), line[(i + 1) % line.length]],
        [ax, az, bx, bz] = [point[0] - a[0], point[1] - a[1], b[0] - point[0], b[1] - point[1]];
      return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    });

const CROSS = [
  { line: [[-60, 0], [60, 0]], width: 7 }, // prettier-ignore
  { line: [[0, 0], [0, 50]], width: 6 }, // prettier-ignore
];

test('a road bends as it is driven, no further from its line than it may, and keeps its ends and heights', () => {
  const line = [[0, 0, 1], [40, 0, 3], [40, 40, 5]], // prettier-ignore
    { points } = roundCorners(line, { radius: () => 20, aside: 3 });
  assert.deepEqual([points[0], points.at(-1)], [line[0], line[2]]);
  assert.ok(Math.max(...turns(points)) < 0.16);
  // heights go on rising along it
  assert.ok(points.every(([, , y], i) => !i || y >= points[i - 1][2]));
  const [{ line: round }] = smoothRoads([{ line: [[0, 0], [40, 0], [40, 40]], width: 5 }]); // prettier-ignore
  assert.ok(Math.min(...round.map(([x, z]) => Math.hypot(x - 40, z))) <= 1.2, 'it left its corner');
  assert.ok(bendOf({ width: 8 }) > bendOf({ width: 3 }) && bendOf({ width: 3, bend: 4 }) === 4);
});

test('a road that runs straight on keeps the heights told on its way, on both sides of a bend and round a closed one', () => {
  const crest = [[0, 0, 0], [10, 0, 2], [20, 0, 1], [40, 0, 1], [40, 15, 4], [40, 40, 0]], // prettier-ignore
    { points } = roundCorners(crest, { radius: () => 10, aside: 3 }),
    holds = (all, told) => assert.ok(all.some(point => Math.hypot(...point.map((n, i) => n - told[i])) < 1e-9), `${told} is lost`); // prettier-ignore
  for (const told of [crest[1], crest[2], crest[4]]) holds(points, told);
  const square = [[0, 0, 0], [15, 0, 3], [30, 0, 0], [30, 30, 0], [15, 30, 5], [0, 30, 0], [0, 15, 7]], // prettier-ignore
    round = roundCorners(square, { radius: () => 6, closed: true, aside: 3 }).points;
  for (const told of [square[1], square[4], square[6]]) holds(round, told);
  // each lies once, and in its order
  const along = round.map(([x, z], i) => Math.hypot(round.at(i - 1)[0] - x, round.at(i - 1)[1] - z));
  assert.ok(Math.min(...along) > 0.05 && along.reduce((sum, long) => sum + long, 0) < 120, 'it runs back and forth');
  // what has no height needs no more points than its bends do
  assert.equal(roundCorners([[0, 0], [10, 0], [20, 0]], { radius: () => 10 }).points.length, 2); // prettier-ignore
});

test('an island between two carriageways stays, also where roads cross it at both its ends', () => {
  const lane = z => ({ line: [[-70, z], [70, z]], width: 7, isOneWay: true }), // prettier-ignore
    over = x => ({ line: [[x, 0], [x, 9.1]], width: 7 }), // prettier-ignore
    { kerbs } = roadSurface({ roads: [lane(0), lane(9.1), over(-50), over(50)] }),
    isOnRoad = coveredBy(kerbs),
    islands = kerbs.filter(kerb => polygonArea(kerb) < 0),
    long = Math.max(...islands.map(kerb => Math.max(...kerb.map(([x]) => x)) - Math.min(...kerb.map(([x]) => x))));
  for (const x of [-40, 0, 40]) assert.ok(!isOnRoad(x, 4.55), `asphalt in place of the island at ${x}`);
  assert.ok(long > 86, `only ${long.toFixed(1)} m of it are left`);
  assert.ok(isOnRoad(-50, 4.55) && isOnRoad(50, 4.55), 'one drives across at both ends');
});

test('a road that ends in the open keeps its breadth to its end, whichever way it runs', () => {
  const line = [[0, 0], [0, 40], [0, 41.5]]; // prettier-ignore
  for (const points of [line, line.toReversed()]) {
    const isOnRoad = coveredBy(roadSurface({ roads: [{ line: points, width: 6 }] }).kerbs);
    for (const z of [3, 20, 39]) assert.ok(isOnRoad(2.8, z) && isOnRoad(-2.8, z), `narrower at ${z}`);
  }
});

test('roads that go on in one another are one chain, and a side road is another', () => {
  const chains = chainRoads([
    { line: [[0, 0], [10, 0]] }, // prettier-ignore
    { line: [[20, 1], [10, 0]] }, // prettier-ignore
    { line: [[10, 0], [10, 20]] }, // prettier-ignore
  ]);
  assert.deepEqual(chains.map(({ rows }) => rows.length).sort(), [1, 2]);
});

test('two roads that meet are one sheet: its corners round, its kerb closed, its breadth kept', () => {
  const { kerbs } = roadSurface({ roads: CROSS }),
    isOnRoad = coveredBy(kerbs);
  assert.equal(kerbs.length, 1);
  assert.ok(polygonArea(kerbs[0]) > 0, 'what is covered lies to its left');
  assert.ok(Math.max(...turns(kerbs[0], true)) < 0.32, 'a kerb with a corner in it');
  for (const [x, z, is] of [
    [-30, 3.3, true],
    [-30, 3.8, false],
    [2.8, 30, true],
    [3.3, 30, false],
    [4.2, 4.6, true],
    [9, 9, false],
  ])
    // prettier-ignore
    assert.equal(isOnRoad(x, z), is, `${x},${z}`);
  assert.ok(cornerOf({ width: 7 }) > cornerOf({ width: 7, isOneWay: true }) && cornerOf({ corner: 2 }) === 2);
});

test('an island between roads has a kerb of its own, and one too small for a man to stand on is none', () => {
  const ring = half => ({ line: [[-half, -half], [half, -half], [half, half], [-half, half], [-half, -half]], width: 5 }); // prettier-ignore
  assert.equal(roadSurface({ roads: [ring(12)] }).kerbs.length, 2);
  assert.equal(roadSurface({ roads: [ring(3)] }).kerbs.length, 1);
});

test('a two-metre median survives rounding at both ends between turns', () => {
  const roads = [
    ...[0, 9].map(x => ({
      line: [
        [x, 0],
        [x, 100],
      ],
      width: 7,
      isOneWay: true,
    })),
    ...[0, 100].map(z => ({
      line: [
        [0, z],
        [9, z],
      ],
      width: 7,
    })),
  ];
  const { kerbs } = roadSurface({ roads }),
    on = coveredBy(kerbs);
  assert.equal(kerbs.length, 2);
  for (let z = 0; z <= 100; z++) {
    assert.ok(on(3.3, z) && on(5.7, z));
    if (z >= 9 && z <= 91) assert.ok(!on(4.5, z), String(z));
    if (z < 3 || z > 97) assert.ok(on(4.5, z));
  }
  assert.ok(kerbs.every(line => Math.max(...turns(line, true)) < 0.32));
});

test('a yard joins the road beside it without a step in the kerb', () => {
  const yard = [[10, 2], [10, 25], [40, 25], [40, 2]], // prettier-ignore
    { areas, kerbs } = roadSurface({ roads: [CROSS[0]], lots: [yard, [...yard].reverse().map(([x, z]) => [x - 60, z])] });
  assert.equal(kerbs.length, 1);
  assert.deepEqual(
    areas.filter(({ lot }) => lot !== undefined).map(({ lot }) => lot),
    [0, 1],
  );
  assert.ok(coveredBy(kerbs)(25, 20) && coveredBy(kerbs)(-35, 20));
});

test('what closed lines go round is cut into convex pieces, holes and all, and asked for square by square it is the same', () => {
  const outer = [[-11, -7], [-11, 9], [13, 9], [13, -7]], // prettier-ignore
    hole = [[-3, -2], [4, -2], [4, 3], [-3, 3]], // prettier-ignore
    loops = [outer, hole];
  for (const size of [2, 5, 8]) {
    const parts = partsWithin(loops, size),
      { partsAt } = squaresWithin(loops, size);
    near(sum(parts), 24 * 16 - 35, 1e-6);
    for (const part of parts) assert.ok(polygonArea(part) > 0, 'a piece runs the wrong way');
    let whole = 0;
    for (let k = -8; k < 8; k++) for (let j = -8; j < 8; j++) whole += sum(partsAt(k, j));
    near(whole, 24 * 16 - 35, 1e-6);
  }
});

test('kerbs hold their group: over what is told before it, under what is told after, and nothing of it beyond', () => {
  const { areas, kerbs } = roadSurface({ roads: CROSS }),
    sheet = { surface: 'asphalt', colour: 0x515255, rise: -0.13 },
    held = { kerbs: kerbs.map(line => ({ line, group: 'road', width: 0.18, holds: sheet })), heightAt: () => 0 },
    rect = { x0: -40, z0: -20, x1: 40, z1: 40 },
    lawn = { points: [[-20, -20], [-20, 40], [20, 40], [20, -20]], surface: 'flags', colour: 0xaaaaaa }, // prettier-ignore
    mark = { points: [[-1, -1], [-1, 1], [1, 1], [1, -1]], surface: 'marking', colour: 0xffffff, rise: -0.13 }, // prettier-ignore
    own = areas.map(({ road: _, ...area }) => ({ ...area, ...sheet, group: 'road', edge: false })),
    laid = layGround({ ...held, rect, areas: [lawn, ...own, mark] });
  for (const [x, z, is] of [
    [-30, 0, 'asphalt'],
    [10, 2, 'asphalt'],
    [4, 4.4, 'asphalt'],
    [0, 0, 'marking'],
    [10, 10, 'flags'],
    [-30, 10, 'grass'],
  ])
    // prettier-ignore
    assert.equal(laid.surfaceAt(x, z), is, `${x},${z}`);
  near(laid.heightAt(-30, 0), -0.13);
  // with no area of the group at all the kerbs still hold theirs, over all that is told
  assert.equal(layGround({ ...held, rect, areas: [lawn] }).surfaceAt(10, 2), 'asphalt');
  // and in the country round a land, whose squares under them are as fine as is asked
  const country = layCountry({ ...held, size: 32, cell: 2, areas: [mark], round: { size: 160, cell: 16, fine: 4 } });
  for (const [x, z, is] of [
    [-30, 0, 'asphalt'],
    [50, 2, 'asphalt'],
    [0, 40, 'asphalt'],
    [40, 40, 'grass'],
    [4, 4.4, 'asphalt'],
  ])
    // prettier-ignore
    assert.equal(country.surfaceAt(x, z), is, `${x},${z} in the country`);
});

test('steps are moved off a road whole and no further than need be, and left out where there is no place', () => {
  const isRoad = (x, z) => Math.abs(z) < 3,
    steps = { from: [0, 2], to: [0, 6], y0: 0, y1: 1.2, width: 2, steps: 8 },
    free = { ...steps, from: [0, 4], to: [0, 8] },
    [moved, kept] = flightsBeside([steps, free], isRoad);
  assert.equal(kept, free);
  assert.ok(moved.from[1] >= 3 && moved.from[1] < 3.5, `${moved.from}`);
  near(moved.to[1] - moved.from[1], 4);
  assert.deepEqual(
    flightsBeside([steps], () => true),
    [],
  );
});

test('the lip of the lowest tread stays off the road at either end of a flight', () => {
  const steps = { from: [0, 0.01], to: [0, 3.01], y0: 0, y1: 1.2, width: 2, steps: 8 },
    down = { ...steps, from: steps.to, to: steps.from, y0: steps.y1, y1: steps.y0 },
    isRoad = (x, z) => z < 0,
    [uphill, downhill] = flightsBeside([steps, down], isRoad);
  near(uphill.from[1], 0.03);
  near(downhill.to[1], uphill.from[1]);
  near(downhill.from[1], uphill.to[1]);
  assert.deepEqual(flightsBeside([steps], isRoad, { most: 0 }), []);
  const [moved] = flightsBeside([steps], (x, z) => z < 0.25);
  near(moved.from[1], 0.28);
});

test('a path stops at a kerb, steps over a road are cut there or moved, and a bed lies whole on one side', () => {
  const isOn = (x, z) => Math.abs(z) < 3,
    stops = stopsAtKerbs([[0, -10], [0, 10]], isOn); // prettier-ignore
  assert.deepEqual(
    stops.map(({ at }) => at[1]),
    [-10, -3, 3, 10],
  );
  assert.deepEqual(
    stops.map(({ isLast }) => isLast),
    [false, true, true, false],
  );
  const parts = besideRoads([[0, -10], [0, 0], [0, 10]], isOn); // prettier-ignore
  assert.equal(parts.length, 2);
  assert.ok(parts.flat().every(([x, z]) => !isOn(x, z)));
  assert.equal(besideRoads([[0, 4], [0, 9]], isOn), null); // prettier-ignore
  const steps = [[0, 0, 1], [0, 1.2, 7]], // prettier-ignore
    moved = movedOffRoads(steps, isOn);
  assert.ok(moved[0][2] > 3 && moved[0][2] < 3.5);
  near(moved[1][2] - moved[0][2], 6);
  assert.equal(movedOffRoads([[0, 0, 5], [0, 1, 9]], isOn)[0][2], 5); // prettier-ignore
  assert.deepEqual(wholeBeside([5, 0], [0, 1], { isOn, half: 0.6 }), [5, 0]);
  assert.ok(wholeBeside([5, 2.9], [0, 1], { isOn, half: 0.6 })[1] > 3.9);
  assert.equal(wholeBeside([5, 2.9], [1, 0], { isOn, half: 0.6 }), null);
});

test('a kerb runs round the corners of its edge, and nothing too small has one', () => {
  const kerb = easedKerb([[0, 0], [30, 0], [30, 20], [0, 20]]); // prettier-ignore
  kerb.forEach((point, i) => {
    const [before, next] = [kerb.at(i - 1), kerb[(i + 1) % kerb.length]],
      turn = Math.atan2(next[1] - point[1], next[0] - point[0]) - Math.atan2(point[1] - before[1], point[0] - before[0]);
    assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= 0.3, `a corner at ${point}`);
  });
  assert.equal(easedKerb([[0, 0], [0, 1], [1, 1], [1, 0]]), null); // prettier-ignore
});
