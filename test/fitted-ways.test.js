import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fillGap,
  footOfDoor,
  groundThrough,
  inOneFall,
  landingSlabs,
  landingsOf,
  leadToWays,
  pastSteps,
  stairAprons,
  splitAtSteps,
} from '../geometry/ground/fitted-ways.js';
import { steppedPaving } from '../geometry/ground/stepped-paving.js';
import { doorsOut, placeBefore } from '../geometry/premises/doors-out.js';
import { heldHeights, workedHeights } from '../geometry/ground/ground-heights.js';
import { layGround } from '../geometry/ground/laid-ground.js';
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
  assert.equal(foot.z, 12);
  assert.deepEqual([foot.width, foot.y], [6, 0.4], 'as broad as the steps, and as high as their foot');
  assert.ok(footOfDoor({ x: 6, z: 8, ...south }, []).out < 0.1);
});

test('a door path meets a narrow skew edge exactly, ignores a grazing corner and stops at the survey limit', () => {
  const door = { x: 0, z: 0, ...south, y: 1, width: 2 },
    strip = {
      points: [
        [-1, 2],
        [-1, 2.1],
        [1, 2.3],
        [1, 2.2],
      ],
      y: 0,
      width: 3,
    },
    corner = {
      points: [
        [0, 4],
        [1, 5],
        [1, 3],
      ],
      y: 5,
    },
    foot = footOfDoor(door, [strip, corner]);
  assert.ok(Math.abs(foot.z - 2.2) < 1e-9);
  assert.deepEqual([foot.y, foot.width], [0, 3]);
  assert.equal(footOfDoor(door, [strip], 2.15).out, 2.15);
  assert.equal(footOfDoor(door, [strip], 2).y, door.y);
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
    held = heldHeights(worked, cell);
  for (const x of [-4.4, 0, 4.4]) {
    assert.ok(Math.abs(held(x, 0.4)) < 0.05, `head at ${x}: ${held(x, 0.4)}`);
    assert.ok(Math.abs(held(x, -2.6) + 0.93) < 0.05, `foot at ${x}: ${held(x, -2.6)}`);
  }
  assert.ok(Math.abs(held(20, 0) - 2) < 1e-6); // far off the land is as it was
});

test('a height held at points is right on them and even between them, from any corner', () => {
  const heightAt = (x, z) => x * x + z,
    held = heldHeights(heightAt, 2, [1, 0]);
  assert.equal(held(3, 4), 13);
  assert.equal(held(4, 4), (9 + 25) / 2 + 4);
  assert.equal(held(-2, -3), (1 + 9) / 2 - 3);
});

test('an end of a flight that the ground misses gets a slab as high as it, and one that is met gets none', () => {
  const flight = { from: [0, 0], to: [0, -2], width: 4, y0: 1, y1: 0 },
    slabs = landingSlabs([flight], { heightAt: (x, z) => (z > 0 ? 0.8 : 0), long: 1.2 });
  assert.equal(slabs.length, 1);
  assert.equal(slabs[0].y, 1);
  assert.ok(
    insidePolygon(slabs[0].points, 1.9, 1.1) && !insidePolygon(slabs[0].points, 0, 1.3) && !insidePolygon(slabs[0].points, 0, -0.1),
  );
  assert.equal(landingSlabs([flight], { heightAt: (x, z) => (z > 0 ? 1.04 : 0) }).length, 0);
});

test('two flights that meet at an angle have the wedge between their edges filled, once', () => {
  const upper = { from: [0, 4], to: [0, 0], width: 4, y0: 1, y1: 0 },
    [ux, uz] = [Math.sin(0.5), -Math.cos(0.5)],
    lower = { from: [0, 0], to: [ux * 4, uz * 4], width: 4, y0: 0, y1: -1 },
    heightAt = (x, z) => (z > 2 ? 1 : z < -2 ? -1 : 0.5), // it misses the ends that meet
    slabs = landingSlabs([upper, lower], { heightAt });
  assert.equal(slabs.length, 1);
  assert.equal(slabs[0].y, 0);
  assert.ok(insidePolygon(slabs[0].points, -1.8, -0.4), 'on the open side');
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

test('a stepped paving meets its rim, both ends of its flight and its door, not the bumps between', () => {
  const heightAt = (x, z) => z * -0.05 + (z > 4 && z < 10 && x > 5 && x < 15 ? 1 : 0), // a mound in it
    flight = { from: [10, 14], to: [10, 16], width: 6, y0: -0.4, y1: -1.2 },
    far = { from: [90, 0], to: [90, 2], width: 3, y0: 50, y1: 51 },
    { y, points, blend } = steppedPaving({
      points: box(0, 0, 20, 30),
      heightAt,
      flights: [flight, far],
      doors: [{ x: 1, z: 22, y: -1.5 }],
      soft: 0.5,
    }),
    near = (got, want, where) => assert.ok(Math.abs(got - want) < 0.03, `${where}: ${got}, not ${want}`);
  assert.equal(points.length, 4);
  assert.equal(blend, 3);
  for (const x of [7.6, 10, 12.4]) {
    near(y(x, 14), -0.4, `head at ${x}`);
    near(y(x, 16), -1.2, `foot at ${x}`);
  }
  near(y(1, 22), -1.5, 'door');
  near(y(0, 0), 0, 'corner');
  assert.ok(y(10, 7) < 0, `the mound shows: ${y(10, 7)}`);
});

test("a stepped paving comes to the brink of a court beside it at the height that is told, not the land's", () => {
  const o = { points: box(0, 0, 20, 30), heightAt: () => 2 },
    edges = [10, 12, 14, 16].map(z => [-0.5, z, 1.5]);
  assert.ok(Math.abs(steppedPaving(o).y(0.5, 13) - 2) < 0.01);
  assert.ok(Math.abs(steppedPaving({ ...o, edges }).y(0.5, 13) - 1.5) < 0.1);
  assert.ok(Math.abs(steppedPaving({ ...o, edges }).y(19, 2) - 2) < 0.05);
});

test('the doors out of a turned house stand in the world, a level place before each', () => {
  const plan = {
      ...{ name: 'store', at: [40, 10], y: 2, turn: Math.PI / 2, outline: box(0, 0, 12, 8) },
      storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }, { at: [6, 0], wide: 1, barred: true }] } }], // prettier-ignore
    },
    doors = doorsOut(plan),
    [door] = doors;
  assert.equal(doors.length, 1); // the barred one is none
  assert.deepEqual(
    [door.z, door.y, door.nx, door.nz].map(value => Math.round(value * 1e3) / 1e3 + 0),
    [4, 2, 1, 0],
  );
  assert.ok(door.x > 47.6 && door.x < 48, `${door.x}`); // within the thickness of its wall
  // onto a deck of its own, told in the house's frame, or into a court dug down, told in the world's
  const decked = { ...plan, around: { decks: [{ outline: box(3, 8, 9, 11) }] } };
  assert.equal(doorsOut(decked).length, 1);
  assert.equal(doorsOut(decked, { onDecks: false }).length, 0);
  assert.equal(doorsOut(plan, { onDecks: false }).length, 1);
  assert.equal(doorsOut(plan, { leaveOut: [box(48, 0, 52, 8)] }).length, 0);
  assert.deepEqual(door.leaves, [{ x: door.x, z: door.z, wide: 1.8, high: door.high }]);
  const { points, y } = placeBefore(door, { half: 1, deep: 3 });
  assert.equal(y, 2);
  assert.ok(insidePolygon(points, 50, 4) && !insidePolygon(points, 47, 4) && !insidePolygon(points, 50, 5.5));
});

test('of a glazed front the way in is its doorway, not all its glass', () => {
  const [door] = doorsOut({
      ...{ name: 'shop', at: [40, 10], y: 0, turn: Math.PI / 2, outline: box(0, 0, 12, 8) },
      storeys: [{ height: 3.4, rooms: { name: 'shop', doors: [{ at: [6, 8], wide: 1, high: 2.1, glazed: { wide: 5, high: 3, across: 5, doors: [0.1] } }] } }], // prettier-ignore
    }),
    [way, ...others] = door.leaves;
  assert.equal(door.wide, 5);
  assert.deepEqual([others.length, way.high], [0, 2.1]);
  assert.ok(Math.abs(way.wide - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(way.x - door.x, way.z - door.z) - 2) < 1e-6, 'in the first of its five columns');
  assert.ok(Math.abs((way.x - door.x) * door.nx + (way.z - door.z) * door.nz) < 1e-6, 'along the wall');
});

test('a way to a door begins past the steps its house brings beside it, and never goes back up those one has come by', () => {
  const foot = { x: 0, z: 0, nx: -1, nz: 0, y: -7.4 },
    on = { from: [-0.5, -3], to: [-5.5, -3], width: 3, y0: -7.4, y1: -5.4 },
    back = { from: [4, 0], to: [0.5, 0], width: 7, y0: -6.4, y1: -7.4 };
  const past = pastSteps(foot, [back, on]);
  assert.deepEqual([past.y, past.width, past.nx, past.z], [-5.4, 3, -1, -3]);
  assert.equal(past.x, -5.5);
  assert.equal(pastSteps(foot, [back]), foot);
  assert.equal(pastSteps(foot, [{ ...on, y0: -9, y1: -7 }]), foot); // they begin on another level
  assert.equal(pastSteps({ ...foot, y: undefined }, [on]).x, 0);
});

test('paving reaches a skew kerb across the whole stair but stays away from a side road and a turn', () => {
  const flight = { from: [0, 0], to: [0, 5], width: 3, widthTo: 2, turnFrom: [0, -2] },
    road = (x, z) => z < -1 || z > 7 + x / 2,
    areas = stairAprons([flight], { isOnRoad: road });
  assert.equal(areas.length, 1);
  assert.ok(insidePolygon(areas[0].points, 0.99, 7.45));
  assert.ok(!insidePolygon(areas[0].points, 1.1, 5.2));
  assert.equal(stairAprons([flight], { isOnRoad: road, reach: 2 }).length, 0);
  assert.equal(stairAprons([flight], { isOnRoad: (x, z) => x > -0.2 && z > 5 }).length, 0);
});

test('paving stays whole around bends between steep sections in either direction', () => {
  const line = [
      [0, 0, 0],
      [0, 0.5, 1],
      [0, 0.5, 2],
      [2, 0.7, 2],
      [2, 0, 3],
      [2, -1, 4],
      [5, -1, 4],
    ],
    way = { line, width: 3 },
    { paths, steps } = splitAtSteps([way], 0.1);
  assert.deepEqual(
    paths.map(row => row.line),
    [line.slice(1, 4), line.slice(5)],
  );
  assert.deepEqual(
    steps.map(row => row.line),
    [line.slice(0, 2), line.slice(3, 5), line.slice(4, 6)],
  );
  assert.ok([...paths, ...steps].every(row => row.width === 3));
  assert.deepEqual(splitAtSteps([way], 1), { paths: [way], steps: [] });
});

test('a path landing levels the selected end only and covers a dip without carrying it into the path', () => {
  const flight = { from: [0, 0], to: [0, 2], y0: 1, y1: 2, width: 3 },
    feet = [{ x: 0, z: 0 }],
    grades = landingsOf([flight], { feet, cell: 2 });
  assert.equal(grades.length, 1);
  assert.equal(grades[0].y, 1);
  assert.ok(insidePolygon(grades[0].points, 0, -1));
  assert.ok(!insidePolygon(grades[0].points, 0, 2.1));
  assert.deepEqual(landingsOf([flight], { feet: [] }), []);
  assert.deepEqual(
    landingsOf([flight], { feet: [{ x: 0, z: 2 }] }).map(g => g.y),
    [2],
  );
  const slabs = landingSlabs([flight], { feet, heightAt: (x, z) => (z < -0.25 ? 1 : 0.9) });
  assert.equal(slabs.length, 1);
  assert.equal(slabs[0].y, 1);
  assert.deepEqual(landingSlabs([flight], { feet, heightAt: () => 0.9 }), []);
});

test('the paving past a level landing takes up the cross slope without a step at either seam', () => {
  const flight = { from: [0, 0], to: [0, 2], y0: 1, y1: 2, width: 3 },
    heightAt = (x, z) => 1 + 0.01 * x + 0.08 * (1 + z),
    areas = landingSlabs([flight], { feet: [{ x: 0, z: 0 }], heightAt, off: 0.015, blend: 0.6 }).map(strip => ({
      ...strip,
      surface: 'granite',
      colour: 0x9a958c,
    })),
    land = layGround({ heightAt, areas, rect: { x0: -4, z0: -4, x1: 4, z1: 4 } });
  for (const x of [-1.4, 0, 1.4]) {
    for (const d of [0.1, 0.999, 1.001, 1.3, 1.599, 1.601]) {
      const share = Math.min(1, Math.max(0, (d - 1) / 0.6));
      assert.ok(Math.abs(land.heightAt(x, -d) - (1 + share * (heightAt(x, -d) - 1))) < 1e-6);
    }
  }
});

test('an off-centre door gets a full-width apron and a level grade only on the edge it reaches', () => {
  const flights = [{ from: [2, 1], to: [5, 5], width: 2, widthTo: 6, y0: 1, y1: 3 }],
    feet = [{ x: 7, z: 3.5 }], // 2.5 m off centre along the wider edge
    [grade] = landingsOf(flights, { feet, spare: 0 }),
    [apron] = stairAprons(flights, { feet, long: 1.5 });
  assert.equal(grade.y, 3);
  assert.equal(apron.y, undefined, 'paving follows the grade');
  for (const side of [-1, 1]) {
    assert.ok(insidePolygon(grade.points, 5.3 + side * 2.32, 5.4 - side * 1.74));
    assert.ok(insidePolygon(apron.points, 5.84 + side * 2.32, 6.12 - side * 1.74));
  }
  for (const other of [
    { x: 7.48, z: 3.14 },
    { x: 7, z: 3.52 },
    { x: 4, z: -0.5 },
  ]) {
    assert.deepEqual(stairAprons(flights, { feet: [other] }), []);
    assert.deepEqual(landingsOf(flights, { feet: [other] }), []);
  }
  assert.equal(landingSlabs(flights, { feet, heightAt: (x, z) => 3 - Math.max(0, 7.2 - 0.6 * x - 0.8 * z) }).length, 1);
});
