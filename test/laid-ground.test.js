// Ground laid out in areas: what lies where and how high, without a gap or an overlap, its edges, its steps and its basins; and the cutting,
// the grading and the working of heights it stands on.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ray, Vector3 } from 'three';
import { SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { beamsAlong } from '../geometry/ground/area-edges.js';
import { basinArea, roundOutline } from '../geometry/ground/basin.js';
import { gradeWays } from '../geometry/ground/graded-ways.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { joinPieces } from '../geometry/ground/ground-pieces.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { flightsAlong, flightsRound, layFlight } from '../geometry/ground/outdoor-flight.js';
import { convexParts, cutBy, joinedPiece, squaresUnder, wayGround } from '../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { drawnSurfaces } from './drawn-surfaces.js';
import { FORMS } from './laid-ground.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const sum = parts => parts.reduce((whole, part) => whole + polygonArea(part), 0);
const square = (x, z, half) => [[x - half, z - half], [x - half, z + half], [x + half, z + half], [x + half, z - half]]; // prettier-ignore

test('an outline is cut into convex pieces that together are it', () => {
  const comb = [[0, 0], [0, 6], [2, 6], [2, 2], [4, 2], [4, 6], [6, 6], [6, 2], [8, 2], [8, 6], [10, 6], [10, 0]]; // prettier-ignore
  for (const points of [comb, [...comb].reverse()]) {
    const parts = convexParts(points);
    near(sum(parts), 44);
    for (const part of parts) assert.ok(polygonArea(part) > 0, 'a piece runs the wrong way');
  }
  const { inside, outside } = cutBy(square(0, 0, 2), square(2, 1, 2));
  near(polygonArea(inside) + sum(outside), 16);
  near(polygonArea(inside), 6);
  assert.deepEqual(cutBy(square(0, 0, 1), square(9, 9, 1)), { inside: null, outside: [square(0, 0, 1)] });
});

test('a way covers its breadth round a bend, sharp or slight, and has it to the left of both its sides', () => {
  for (const line of [
    [
      [0, 0],
      [20, 0],
      [38, 4],
    ],
    [
      [0, 0],
      [20, 0],
      [20, 20],
    ],
    [
      [0, 0],
      [20, 0],
      [8, 14],
    ],
  ]) {
    // prettier-ignore
    const { parts, sides } = wayGround(line, 3);
    for (let i = 0; i + 1 < line.length; i++)
      for (let k = 0; k <= 20; k++) {
        const x = line[i][0] + ((line[i + 1][0] - line[i][0]) * k) / 20,
          z = line[i][1] + ((line[i + 1][1] - line[i][1]) * k) / 20;
        if ((i === 0 && k === 0) || (i === line.length - 2 && k === 20)) continue;
        assert.ok(
          parts.some(part => insidePolygon(part, x + 1e-4, z + 2e-4)),
          `nothing lies at ${x}, ${z}`,
        );
      }
    for (const side of sides) {
      const [a, b] = side,
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        left = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 0.1, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 0.1];
      assert.ok(
        parts.some(part => insidePolygon(part, ...left)),
        'a side has its way to the right',
      );
    }
  }
});

test('a graded way keeps its counted steps and its pins, and shares the rest of the fall', () => {
  const heightAt = (x, z) => -z * 0.05,
    [first, flight, last] = gradeWays({
      heightAt,
      ways: [{ line: [[0, 0], [0, 40]] }, { line: [[0, 40], [0, 44]], rise: -1.5 }, { line: [[0, 44], [0, 90]] }], // prettier-ignore
      pins: [
        { x: 0, z: 0, y: 0 },
        { x: 0, z: 90, y: -4.5 },
      ],
    });
  near(flight.line[0][1] - flight.line[1][1], 1.5, 0.02);
  assert.equal(first.line[0][1], 0);
  assert.equal(last.line[1][1], -4.5);
  assert.ok(first.line[1][1] < 0 && first.line[1][1] > -2, 'the way before the steps falls the other way');
});

test('worked land is level under a square and runs out into the land beside it', () => {
  const heightAt = workedHeights({
    heightAt: (x, z) => 10 + x * 0.1,
    grades: [
      { points: square(0, 0, 10), y: 10, blend: 8 },
      { line: [[10, 10, 0], [40, 16, 0]], width: 4, blend: 3 }, // prettier-ignore
    ],
  });
  near(heightAt(-4, 7), 10);
  near(heightAt(25, 1.5), 13);
  near(heightAt(-30, 0), 7);
  assert.ok(heightAt(-13, 0) < 10 && heightAt(-13, 0) > 8.7);
});

test('every square metre is laid once, whatever lies over what', () => {
  for (const [name, form] of Object.entries(FORMS)) {
    const told = form(),
      ground = layGround({ ...told, flights: [], areas: told.areas.map(({ edge: _edge, ...area }) => area) });
    let laid = 0;
    for (const { faces } of ground.tiles()) {
      const { position, normal, faces: count } = faces.parts();
      for (let f = 0; f < count; f++) {
        if (normal[f * 16 + 1] < 30) continue; // a step's side
        const [a, b, c, d] = [0, 1, 2, 3].map(k => [position[(f * 4 + k) * 3], position[(f * 4 + k) * 3 + 2]]);
        laid += polygonArea([a, b, c]) + polygonArea([c, b, d]);
      }
    }
    const { rect } = told;
    near(laid, (rect.x1 - rect.x0) * (rect.z1 - rect.z0), 0.5); // the floors of its pits too
    assert.ok(laid > 1000, name);
  }
});

test('two pieces go together over a whole side they share, where the two are convex as one', () => {
  const left = [[0, 0], [0, 4], [2, 4], [2, 0]], // prettier-ignore
    right = [[2, 0], [2, 4], [5, 4], [5, 0]]; // prettier-ignore
  const whole = joinedPiece(left, right);
  assert.equal(whole.length, 4, 'a corner is left on a straight side');
  near(polygonArea(whole), 20);
  for (const [name, other] of [
    ['only a part of the side', [[2, 0], [2, 3], [5, 3], [5, 0]]], // prettier-ignore
    ['a hollow corner', [[2, 0], [2, 4], [5, 7], [5, 0]]], // prettier-ignore
    ['no side at all', [[3, 0], [3, 4], [5, 4], [5, 0]]], // prettier-ignore
  ])
    assert.equal(joinedPiece(left, other), null, name);
});

test('of two corners a hair apart one stays, or a wedge of the ground would be gone', () => {
  const upper = [[-94, 288], [-94, 289.014139685], [-92.476621632, 289.080099214], [-92.413531882, 288]], // prettier-ignore
    sliver = [[-94, 289.014139685], [-94, 289.014201663], [-92.476622192, 289.080108806], [-92.476621632, 289.080099214]], // prettier-ignore
    whole = joinedPiece(upper, sliver);
  near(polygonArea(whole), polygonArea(upper) + polygonArea(sliver), 1e-3);
});

test('pieces of one area are joined, never those of two areas or of two ways of lying', () => {
  const strip = (x, area, lies) => ({ part: [[x, 0], [x, 4], [x + 1, 4], [x + 1, 0]], area, lies }), // prettier-ignore
    [lawn, road, east, north] = [{}, {}, {}, {}];
  const laid = [
      strip(0, lawn),
      strip(2, lawn),
      strip(1, lawn),
      strip(3, road),
      strip(4, road, east),
      strip(5, road, north),
      strip(6, road, north),
    ],
    joined = joinPieces(laid);
  assert.deepEqual(
    joined.map(({ part, area, lies }) => [polygonArea(part), area === lawn, lies === north]),
    [[12, true, false], [4, false, false], [4, false, false], [8, false, true]], // prettier-ignore
  );
  assert.equal(laid.length, 7, 'the pieces given were changed');
});

test('what lies hidden under a paving costs it no faces, on flat land and on crooked', () => {
  const rect = { x0: 0, z0: 0, x1: 16, z1: 16 },
    hidden = [3, 7, 11].map(x => ({ points: [[x, -1], [x - 2, 17], [x - 1, 17], [x + 1, -1]], surface: 'setts', colour: 0x888888 })), // prettier-ignore
    paving = { points: square(8, 8, 9), surface: 'flags', colour: 0xaaaaaa };
  for (const heightAt of [() => 0, (x, z) => x * z * 0.05]) {
    const [plain, over] = [[paving], [...hidden, paving]].map(areas => {
      const ground = layGround({ heightAt, rect, cell: 4, areas });
      return { ground, count: [...ground.tiles()].reduce((all, { faces }) => all + faces.faces, 0) };
    });
    assert.equal(over.count, plain.count);
    for (let x = 0.7; x < 16; x += 1.3) for (let z = 0.4; z < 16; z += 1.7) near(over.ground.heightAt(x, z), plain.ground.heightAt(x, z));
  }
});

// Whether a ray from a point meets a face that looks towards it.
function meets(faces, eye, way) {
  const { position, faces: count } = faces.parts();
  for (let f = 0; f < count; f++)
    for (const [i, j, k] of [
      [0, 1, 2],
      [2, 1, 3],
    ]) {
      // prettier-ignore
      const [a, b, c] = [i, j, k].map(v => new Vector3().fromArray(position, (f * 4 + v) * 3));
      if (new Ray(eye, way).intersectTriangle(a, b, c, true, new Vector3())) return true;
    }
  return false;
}

test('nobody sees through the land where it is cut away, on a slope and beside a deck', () => {
  const { eye: _eye, aim: _aim, ...garden } = FORMS.garden(),
    slope = { rect: garden.rect, areas: [], heightAt: (x, z) => x * 0.2 + Math.sin(z * 0.4), holes: [{ points: [[-9, -7], [-6, 6], [5, 8], [8, -3]], y: -6 }] }; // prettier-ignore
  for (const [told, middle] of [
    [garden, [0, -14]],
    [slope, [0, 0]],
  ]) {
    // prettier-ignore
    const tiles = [...layGround(told).tiles()].map(({ faces }) => faces),
      [{ points }] = told.holes;
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12,
        eye = new Vector3(middle[0] + Math.cos(angle) * 21, 6, middle[1] + Math.sin(angle) * 21);
      for (const [x, z] of [...points.map(([px, pz]) => [px * 0.96 + middle[0] * 0.04, pz * 0.96 + middle[1] * 0.04]), middle]) {
        const way = new Vector3(x, -1, z).sub(eye).normalize();
        assert.ok(
          tiles.some(faces => meets(faces, eye, way)),
          `the sky is seen through the ground at ${x}, ${z}, from ${eye.toArray()}`,
        );
      }
    }
  }
  const house = [...layGround({ ...slope, holes: [{ ...slope.holes[0], open: true }] }).tiles()];
  assert.ok(!house.some(({ faces }) => meets(faces, new Vector3(0, 6, 0), new Vector3(0, -1, 0))), 'a house closes its own');
});

test('pieces that meet on crooked land have their corners in common, so that no slit is left between them', () => {
  const ground = layGround({
      heightAt: (x, z) => x * z * 0.2,
      rect: { x0: 0, z0: 0, x1: 4, z1: 4 },
      cell: 4,
      areas: [
        { points: [[0, 0], [0, 4], [4, 0]], surface: 'flags', colour: 0xaaaaaa }, // prettier-ignore
        { points: [[1, 1], [1, 5], [3, 5], [3, 1]], surface: 'setts', colour: 0x888888 }, // prettier-ignore
      ],
    }),
    corners = [];
  let edges = [];
  for (const { faces } of ground.tiles())
    for (let i = 0; i < faces.faces; i++) {
      const [a, b, c, d] = [0, 1, 3, 2].map(k => [...faces.position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)]);
      corners.push(a, b, c, d);
      edges.push([a, b], [b, c], [c, d], [d, a]);
    }
  edges = edges.filter(([a, b]) => Math.hypot(a[0] - b[0], a[2] - b[2]) > 1e-3);
  assert.ok(edges.length > 20);
  for (const [a, b] of edges)
    for (const p of corners) {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]],
        long = Math.hypot(dx, dz),
        along = ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / long / long,
        off = Math.abs((p[0] - a[0]) * dz - (p[2] - a[2]) * dx) / long;
      if (off < 1e-3 && along > 0.01 && along < 0.99) near(p[1], a[1] + (b[1] - a[1]) * along, 1e-3);
    }
});

test('a flight cut into a slope has sides, and pavings of one kind a wall where one lies over the other', () => {
  const tilesOf = told => [...layGround({ rect: { x0: -12, z0: -12, x1: 12, z1: 12 }, ...told }).tiles()].map(({ faces }) => faces),
    sees = (tiles, eye, aim) => {
      const way = new Vector3(...aim).sub(new Vector3(...eye)).normalize();
      return tiles.some(faces => meets(faces, new Vector3(...eye), way));
    },
    // the land falls to the south faster than the steps do, so that it stands over them on the way
    cut = tilesOf({ heightAt: (x, z) => 1 - z * 0.05, areas: [], flights: [{ from: [0, 6], to: [0, -6], y0: 0.1, y1: 1.3, width: 3, steps: 6 }] }), // prettier-ignore
    paved = tilesOf({
      heightAt: () => 0,
      areas: [0, 1.2].map(y => ({
        ...{ y, surface: 'setts', colour: 0x888888, group: 'paving', edge: { width: 0.3 } },
        points: [[-9, y ? 0 : -9], [-9, y ? 9 : 0], [9, y ? 9 : 0], [9, y ? 0 : -9]], // prettier-ignore
      })),
    });
  // level land under a flight that ends over it, and land that stands over the first step of one between walls
  const over = tilesOf({ heightAt: () => 0, areas: [], flights: [{ from: [0, 3], to: [0, 0], y0: 0, y1: 0.9, width: 3, steps: 6 }] }),
    sunk = tilesOf({ heightAt: () => 0.4, areas: [], flights: [{ from: [0, 3], to: [0, 0], y0: 0, y1: 0.9, width: 3, steps: 6, cheeks: { width: 0.3, rise: 0.1 } }] }); // prettier-ignore
  const bank = tilesOf({
    heightAt: () => -1.5,
    areas: [],
    flights: [{ from: [0, 3], to: [0, 0], y0: 0, y1: 0.9, width: 3, steps: 6, cheeks: { width: 0.3, rise: 0.1 } }],
  });
  assert.ok(sees(bank, [3, -1, 1.5], [1.8, -1, 1.5]), 'the cheek stops above the ground');
  assert.ok(sees(bank, [1.3, -1, 4], [1.3, -1, 3]), 'the first riser stops above the ground');
  assert.ok(sees(over, [0, 0.8, -4], [0, 0.7, 0]), 'the back of the top step is open');
  assert.ok(sees(sunk, [0, 1.6, -1], [0, 0.3, 3]), 'the ground before the first step is open');
  for (const z of [4.5, 2.5]) assert.ok(sees(cut, [-1.2, 1.1, z], [1.56, 0.85, z]), `the side is open at ${z}`);
  assert.ok(sees(paved, [0, 0.6, -6], [0, 0.6, 3]), 'the lower paving runs on under the higher');
});

test('no face of a laid ground looks away from the side it is seen from', () => {
  for (const form of Object.values(FORMS))
    for (const { faces } of layGround({ ...form(), skirt: 1 }).tiles()) {
      const { position, normal, faces: count } = faces.parts(),
        at = v => [0, 1, 2].map(i => position[v * 3 + i]);
      for (let f = 0; f < count; f++) {
        const [a, b, c] = [at(f * 4), at(f * 4 + 1), at(f * 4 + 2)],
          [p, q] = [b.map((n, i) => n - a[i]), c.map((n, i) => n - a[i])],
          way = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
          with_ = way.reduce((all, n, i) => all + n * normal[f * 16 + i], 0);
        assert.ok(with_ >= -1e-4, `face ${f} is seen from behind`);
      }
    }
});

test('one stands on the steps, the rims and the levels as they are drawn', () => {
  const pool = basinArea({ points: roundOutline(0, 0, 4), y: 0, rise: 0.45, depth: 0.6 }),
    ground = layGround({
      heightAt: x => x * 0.03,
      rect: { x0: -40, z0: -40, x1: 40, z1: 40 },
      areas: [
        { points: square(0, 0, 20), y: 0, surface: 'setts', colour: 0x9a948a },
        { line: [[20, 0], [40, 3]], width: 6, rise: -0.12, surface: 'asphalt', colour: 0x55555a, edge: { width: 0.15 } }, // prettier-ignore
        pool.area,
      ],
      flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 6, y1: -0.9, cheeks: { width: 0.3, rise: 0.3 }, rail: { at: [0.5] } }],
      holes: [{ points: square(10, -12, 3), y: -3 }],
    });
  assert.equal(ground.heightAt(8, 3), 0);
  near(ground.heightAt(0, 0), -0.15); // the basin's floor
  near(ground.heightAt(3.75, 0), 0.45, 1e-3); // its rim
  near(ground.heightAt(-22.9, 0), -0.75);
  near(ground.heightAt(-20.1, 0), 0);
  assert.ok(ground.heightAt(-21.5, 2.6) > ground.heightAt(-21.5, 2.4) + 0.2, 'nothing stands beside the steps');
  assert.equal(ground.heightAt(10, -12), -3);
  near(ground.heightAt(30, 1.5), 0.78, 1e-6);
  assert.deepEqual([ground.surfaceAt(8, 3), ground.surfaceAt(30, 1.5), ground.surfaceAt(30, 20)], ['setts', 'asphalt', 'grass']);
  assert.equal(ground.solids.length, 1);
  assert.ok(pool.water.y < 0.45 && pool.water.y > pool.area.y);
});

test('on land that is twisted one stands on the ground as it is drawn, not a hand over it or in it', () => {
  const ground = layGround({
      heightAt: (x, z) => x * z * 0.012 + Math.sin(x * 0.4) * 0.6,
      rect: { x0: -20, z0: -20, x1: 20, z1: 20 },
      areas: [{ line: [[-18, -6], [0, 2], [18, -9]], width: 4, surface: 'setts', colour: 0x9a948a }], // prettier-ignore
    }),
    drawn = drawnSurfaces();
  for (const { faces } of ground.tiles()) drawn.add(faces, 'ground');
  for (let n = 0; n < 600; n++) {
    const [x, z] = [-19 + ((n * 0.618034) % 1) * 38, -19 + ((n * 0.754878) % 1) * 38];
    assert.ok(Math.abs(drawn.off(x, z, ground.heightAt(x, z))) < 0.01, `${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
});

test('a kerb stops where another way of its kind runs in', () => {
  const ground = layGround({
      heightAt: () => 0,
      rect: { x0: -24, z0: -24, x1: 24, z1: 24 },
      areas: [
        { line: [[-24, 0], [24, 0]], width: 6, rise: -0.12, group: 'road', surface: 'asphalt', colour: 0x555555, edge: { width: 0.2 } }, // prettier-ignore
        { line: [[0, 0], [0, 24]], width: 4, rise: -0.12, group: 'road', surface: 'asphalt', colour: 0x555555, edge: { width: 0.2 } }, // prettier-ignore
      ],
    }),
    tops = [];
  for (const { faces } of ground.tiles()) {
    const { position, kind, normal, faces: count } = faces.parts();
    for (let f = 0; f < count; f++)
      if (kind[f * 16] % SURFACES === SURFACE.granite && normal[f * 16 + 1] > 100)
        tops.push([0, 1, 2, 3].map(k => [position[(f * 4 + k) * 3], position[(f * 4 + k) * 3 + 2]]));
  }
  const bars = tops.filter(top => top.every(([x, z]) => Math.abs(x) < 1.9 && z > 2.5 && z < 3.1));
  assert.ok(tops.length > 20);
  assert.equal(bars.length, 0, 'a kerb lies across the mouth of the way');
});

test('steps bent round a middle rise alike all round, lie edge to edge, and have their rail at the two ends', () => {
  const told = { round: [2, 1], from: [2, -9], to: [2, -7], y0: -0.8, y1: 0, steps: 5, spread: Math.PI / 2, rail: { at: [0, 1] } },
    flights = flightsRound(told).map(layFlight),
    at = (radius, angle) => [2 + Math.cos(angle) * radius, 1 + Math.sin(angle) * radius],
    levels = flights.map((flight, i) => flight.stepAt(...at(9, -Math.PI * 0.75 + (Math.PI / 2 / flights.length) * (i + 0.5))));
  assert.ok(flights.length > 8 && levels.every(level => Math.abs(level - levels[0]) < 1e-9), levels.join());
  for (let i = 0; i + 1 < flights.length; i++)
    for (const corner of flights[i].outline.filter(
      ([x, z]) => Math.abs(Math.atan2(z - 1, x - 2) - (-Math.PI * 0.75 + (Math.PI / 2 / flights.length) * (i + 1))) < 1e-6,
    ))
      assert.ok(
        flights[i + 1].outline.some(([x, z]) => Math.hypot(x - corner[0], z - corner[1]) < 1e-6),
        'no gap between two',
      );
  assert.deepEqual(flights.map(({ solids }) => solids.length).filter(Boolean), [1, 1], 'a rail at each end alone');
  const [first] = flights[0].solids;
  assert.ok(
    Math.hypot(first.x - 2, first.z - 1) > 8 && Math.abs(Math.atan2(first.z - 1, first.x - 2) + Math.PI * 0.75) < 0.02,
    'at its very edge',
  );
});

test('a flight has the steps it is told, level landings, and refuses more landing than ground', () => {
  const flight = layFlight({ from: [0, 10], to: [0, 0], y0: 0, y1: 2.4, width: 3, steps: 15, landings: [{ after: 5, long: 2 }] });
  const levels = new Set();
  for (let z = 9.99; z > 0; z -= 0.02) levels.add(flight.stepAt(0, z).toFixed(3));
  assert.equal(levels.size, 15);
  near(flight.stepAt(0, 0.01), 2.4);
  let level = 0;
  for (let z = 9.99; z > 0; z -= 0.01) if (flight.stepAt(0, z).toFixed(3) === (0.16 * 5).toFixed(3)) level += 0.01;
  near(level, 2 + 8 / 15, 0.03);
  assert.throws(
    () => layFlight({ from: [0, 1], to: [0, 0], y0: 0, y1: 1, width: 2, steps: 5, landings: [{ after: 2, long: 2 }] }),
    /landings/,
  );
  const lane = flightsAlong([[0, 0, 0], [0, 4, -20], [6, 4, -20], [6, 6, -24]], { width: 2 }); // prettier-ignore
  assert.deepEqual(lane.map(({ steps }) => steps), [25, 13]); // prettier-ignore
  assert.equal(lane[0].landings.length, 2);
});

test('a shared edge between the two halves of a road belongs to the road throughout', () => {
  const line = [
      [1.1, 0.3],
      [55.5, 277.7],
    ],
    ground = layGround({
      rect: { x0: 0, x1: 64, z0: 0, z1: 288 },
      heightAt: () => 0,
      areas: [{ line, width: 7, surface: 'asphalt', rise: -0.13 }],
    });
  for (let i = 0; i <= 2000; i++) {
    const [x, z] = line[0].map((v, axis) => v + ((line[1][axis] - v) * i) / 2000);
    assert.equal(ground.surfaceAt(x, z), 'asphalt');
    near(ground.heightAt(x, z), -0.13);
  }
});

test('a house cuts the ground under its floor across the boundary and on both passes over the country', () => {
  const country = layCountry({
      size: 32,
      cell: 2,
      holes: [
        { points: square(16, 3, 4), y: -1, open: true },
        { points: square(-38, 4, 5), y: -2, open: true },
      ],
      round: { size: 96, cell: 8, later: 0, ways: [{ points: square(22, 3, 6), surface: 'flags', colour: 0xaaaaaa }] },
    }),
    down = new Vector3(0, -1, 0);
  assert.ok(country.first < country.tiles.length);
  for (const [x, z, y] of [
    [14, 3, -1],
    [18, 3, -1],
    [-38, 4, -2],
    [21, 3, 0],
  ]) {
    near(country.heightAt(x, z), y);
    const eye = new Vector3(x, 5, z);
    for (const plain of [true, false]) {
      const hit = country.tiles.some((_, i) =>
        meets(plain && i >= country.first ? country.buildPlain(i) : country.buildTile(i), eye, down),
      );
      assert.equal(hit, y === 0, `ground at ${x}, ${z} on the ${plain ? 'first' : 'last'} pass`);
    }
  }
});

test('a road crosses from fine to broad squares on a slope without a step', () => {
  const area = {
      line: [
        [-60, -11],
        [60, -11],
      ],
      width: 6,
      surface: 'asphalt',
      rise: -0.13,
    },
    country = layCountry({
      size: 64,
      cell: 2,
      heightAt: (x, z) => (x * x + z * z) * 0.003,
      areas: [area],
      round: { size: 128, cell: 16, areas: [area] },
    });
  for (const edge of [-32, 32]) {
    near(country.heightAt(edge, -11), country.heightAt(edge + Math.sign(edge) * 1e-6, -11));
    near(country.heightAt(-9, edge), country.heightAt(-9, edge + Math.sign(edge) * 1e-6));
  }
  near(country.heightAt(0, -11), 0.003 * 122 - 0.13);
});

test('an edge follows the land where it bends, and leaves no hole at a sharp corner', () => {
  // land that falls away from the line x = 0 on both sides, and a terrace over it that ends in a sharp corner
  const heightAt = x => -Math.abs(x) * 0.3,
    rect = { x0: -16, z0: -16, x1: 16, z1: 16 },
    points = [[-9, -6], [-9, -3], [9.5, -5.2]], // prettier-ignore
    ground = layGround({
      heightAt,
      rect,
      cell: 2,
      base: { surface: 'grass', colour: 0x778855 },
      areas: [{ points, surface: 'concrete', colour: 0xaaaaaa, y: 0.4 }],
    }),
    faces = [...ground.tiles()].map(tile => tile.faces);
  points.forEach((from, i) => {
    const to = points[(i + 1) % points.length],
      length = Math.hypot(to[0] - from[0], to[1] - from[1]),
      out = new Vector3(-(to[1] - from[1]) / length, 0, (to[0] - from[0]) / length);
    for (let along = 0.06; along < length - 0.05; along += 0.31) {
      const [x, z] = [from[0] + ((to[0] - from[0]) * along) / length, from[1] + ((to[1] - from[1]) * along) / length];
      for (const up of [0.02, 0.5, 0.97]) {
        const low = heightAt(x),
          eye = new Vector3(x, low + (0.4 - low) * up, z).addScaledVector(out, 0.5);
        assert.ok(faces.some(each => meets(each, eye, out.clone().negate())), `one sees in at ${x.toFixed(2)}, ${z.toFixed(2)}, ${up} up`); // prettier-ignore
      }
    }
  });
});

test('a hem hangs down from the seam round what is laid finely elsewhere', () => {
  const rect = { x0: -32, z0: -32, x1: 32, z1: 32 },
    ground = layGround({ heightAt: () => 3, rect, cell: 16, areas: [], within: { x0: -16, z0: -16, x1: 16, z1: 16 }, skirt: 2 }),
    faces = [...ground.tiles()].map(tile => tile.faces);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) // prettier-ignore
    assert.ok(faces.some(each => meets(each, new Vector3(3 * z, 2, 3 * x), new Vector3(x, 0, z))), `from within towards ${x}, ${z}`); // prettier-ignore
});

test('a kerb shows its end only where nothing goes on from it', () => {
  const beams = beamsAlong({
    ...{ line: [[0, 0], [10, 0], [20, 5]], closed: false, width: 0.2 }, // prettier-ignore
    beyond: () => 'grass',
    levels: (_, x) => (x > 9.9 ? [0.3, 0.42] : [0, 0.12]),
  });
  assert.ok(beams[0].open[0] && beams.at(-1).open[1]);
  assert.equal(beams.filter(({ open }) => open[0]).length, 1);
  assert.equal(beamsAlong({ line: [[0, 0], [9, 0], [9, 9], [0, 9]], closed: true, width: 0.2, beyond: () => 'grass', levels: () => [0, 0.12] }).filter(({ open }) => open[0] || open[1]).length, 0); // prettier-ignore
});

test('a land given in large pieces is the one given in small', () => {
  const field = { points: [[-900, -900], [-900, 900], [900, 900], [900, -900]], surface: 'soil', colour: 0x7a6a50 }, // prettier-ignore
    yard = { points: [[-60, -50], [-60, 40], [30, 40], [30, -50]], surface: 'gravel', colour: 0x8a8478, edge: false }, // prettier-ignore
    lane = { line: [[-400, -30], [0, 10], [400, 80]], width: 5, surface: 'asphalt', colour: 0x8a8478, edge: false }, // prettier-ignore
    lay = tile =>
      layGround({
        heightAt: (x, z) => x / 40 + z / 90,
        rect: { x0: -512, z0: -512, x1: 512, z1: 512 },
        areas: [field, yard, lane],
        cell: 16,
        tile,
      }),
    [wide, narrow] = [512, 64].map(lay);
  const sizeOf = ground => {
    let sum = 0;
    for (const box of ground.boxes()) {
      const { position: p, faces } = ground.buildBox(box);
      for (let f = 0; f < faces; f++)
        for (const [a, b, c] of [
          [0, 3, 6],
          [6, 3, 9],
        ].map(three => three.map(n => f * 12 + n)))
          sum += ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2])) / 2;
    }
    return sum;
  };
  assert.ok(Math.abs(sizeOf(wide) - 1024 * 1024) < 1 && Math.abs(sizeOf(narrow) - 1024 * 1024) < 1);
  for (let i = 0; i < 2000; i++) {
    const [x, z] = [Math.sin(i * 12.9) * 500, Math.sin(i * 78.2) * 500];
    assert.equal(wide.areaAt(x, z)?.surface, narrow.areaAt(x, z)?.surface);
    assert.equal(wide.heightAt(x, z), narrow.heightAt(x, z));
  }
});

test('a road that continues in smaller squares outside a town joins at their actual grade', () => {
  const way = {
    line: [
      [-64, -11],
      [64, -11],
    ],
    width: 7,
    surface: 'asphalt',
    rise: -0.13,
  };
  const land = layCountry({
    size: 64,
    cell: 2,
    heightAt: (x, z) => (x * x + z * z) * 0.003,
    areas: [way],
    round: { size: 128, cell: 16, fine: 4, ways: [way] },
  });
  for (const x of [-32, 32]) {
    for (const z of [-13, -12, -11, -10, -9]) near(land.heightAt(x, z), land.heightAt(x + Math.sign(x) * 1e-6, z));
    near(land.heightAt(x, -12), 0.003 * (32 ** 2 + 12 ** 2) - 0.13);
  }
});

test('a part is filed in every square it reaches into, and a long one aslant not in all beside it', () => {
  const squaresOf = part => {
    const found = [];
    squaresUnder(part, 8, (i, j) => found.push(`${i},${j}`));
    return found.sort();
  };
  assert.deepEqual(squaresOf([[1, 1], [1, 2], [2, 2], [2, 1]]), ['0,0']); // prettier-ignore
  assert.deepEqual(squaresOf([[7, 1], [7, 2], [8, 2], [8, 1]]), ['0,0', '1,0'], 'up to a line is on both sides of it'); // prettier-ignore
  const way = [[0.5, 0], [0, 0.5], [79.5, 80], [80, 79.5]], // prettier-ignore
    squares = new Set(squaresOf(way));
  assert.ok(squares.size < 40, `${squares.size} squares of the 100 of its box`);
  for (let u = 0.01; u < 80; u += 0.37) assert.ok(squares.has(`${Math.floor(u / 8)},${Math.floor(u / 8)}`));
});

test('while a far tile lies plainly, and beside those that lie finely already, no sky shows between two levels', () => {
  const heightAt = (x, z) => 0.6 * Math.sin(x / 40) + 0.4 * Math.cos(z / 30),
    line = [[-1000, 40], [1000, 95]], // prettier-ignore
    walk = { points: [[-1000, 44.5], [-1000, 60], [1000, 115], [1000, 99.5]], surface: 'granite', colour: 0xb0aca4, rise: 0.35, edge: { width: 0.3 } }, // prettier-ignore
    road = { line, width: 9, surface: 'asphalt', colour: 0x555555, rise: -0.1, edge: false },
    country = layCountry({ size: 128, heightAt, round: { size: 2048, cell: 16, fine: 4, later: 200, areas: [walk], ways: [road] } }),
    { tiles, first } = country,
    late = tiles.map((_, i) => i).filter(i => i >= first && tiles[i].x0 >= 200 && tiles[i].x1 <= 720),
    [plain, fine] = [country.buildPlain, country.buildTile].map(build => new Map(late.map(i => [i, build(i)])));
  assert.ok(late.length > 2);
  const isIn = ({ x0, x1, z0, z1 }, x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
  for (const isFine of [() => false, () => true, i => i % 2 > 0, i => i % 2 === 0]) {
    const lying = late.map(i => ({ box: tiles[i], faces: (isFine(i) ? fine : plain).get(i) }));
    // along all of it, and closely where one tile ends
    for (const x of [
      ...Array.from({ length: 100 }, (_, i) => 262 + i * 3.7),
      ...[384, 512].flatMap(end => [-3, -1.5, -0.4, 0.4, 1.5, 3].map(off => end + off)),
    ]) {
      const z = 72 + x * 0.0275, // along the edge of the pavement
        eye = new Vector3(x, 2.2, z - 4),
        near = lying.filter(({ box }) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => isIn(box, x + a * 6, z + b * 6))));
      if (!near.some(({ box }) => isIn(box, x, z))) continue;
      for (let aside = -0.4; aside < 0.45; aside += 0.05) {
        const way = new Vector3(x, -0.2, z + aside).sub(eye).normalize();
        assert.ok(near.some(({ faces }) => meets(faces, eye, way)), `the sky is seen through the ground at ${x}, ${z + aside}`); // prettier-ignore
      }
    }
  }
});

test('a raised or a sunken way that ends on the open ground ends in a step, and no sky shows through under it', () => {
  for (const [rise, edge] of [[0.12], [-0.13], [0.12, { width: 0.15, rise: 0.05 }]]) {
    const way = { line: [[0, -10], [0, 10.3]], width: 4, surface: 'concrete', colour: 0xb0aca4, rise, ...(edge && { edge }) }, // prettier-ignore
      land = { rect: { x0: -32, z0: -32, x1: 32, z1: 32 }, heightAt: () => 0, base: { surface: 'grass', colour: 0x586046 }, cell: 4, tile: 64 }, // prettier-ignore
      [{ faces }] = layGround({ ...land, areas: [way] }).tiles();
    for (const [end, past] of [
      [10.3, 1],
      [-10, -1],
    ])
      for (const x of [-1.6, -0.3, 0.8, 1.7]) {
        const [low, eye] = [Math.min(0, rise) + 0.06, new Vector3(x, 0.4, end + (rise > 0 ? 1.5 : -1.5) * past)]; // from the lower side
        assert.ok(
          meets(faces, eye, new Vector3(x, low, end).sub(eye).normalize()),
          `the sky is seen under ${x}, ${end} of a way at ${rise}`,
        );
      }
  }
});

test('a tile is the same, whichever tile was built or place asked for before it', () => {
  // two kerbs lie over each other along one lawn, and the upper one alone reaches into the next tile too
  const kerb = { group: 'lawn', closed: false, width: 0.3, surface: 'concrete', colour: 0x9a9a92 },
    lay = () =>
      layGround({
        heightAt: () => 0,
        rect: { x0: -48, z0: -48, x1: 48, z1: 48 },
        areas: [{ group: 'lawn', points: square(0, 0, 20), y: 0.1, surface: 'grass', colour: 0x7a8052, edge: false }],
        kerbs: [
          { ...kerb, line: [[20, 20], [20, 4]], y: 0.2 },
          { ...kerb, line: [[20, 20], [20, -20]], y: 0.4 },
        ], // prettier-ignore
      }),
    told = faces => JSON.stringify(Object.values(faces).map(part => (ArrayBuffer.isView(part) ? [...part] : part))),
    first = lay(),
    boxes = first.boxes(),
    inTurn = boxes.map(box => told(first.buildBox(box)));
  near(first.heightAt(19.9, 10), 0.4);
  const asked = lay();
  near(asked.heightAt(19.9, -10), 0.4); // where the upper kerb lies alone
  near(asked.heightAt(19.9, 10), 0.4);
  boxes.forEach((box, i) => {
    assert.ok(told(lay().buildBox(box)) === inTurn[i], `tile ${i} alone is another than after the others`);
    assert.ok(told(asked.buildBox(box)) === inTurn[i], `tile ${i} is another once somebody has walked about`);
  });
});
