import assert from 'node:assert/strict';
import test from 'node:test';
import { SIDE } from '../geometry/builder/city-surface.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { planFront } from '../geometry/premises/front-plan.js';
import { infillsOf, lightsOf, revealSides } from '../geometry/premises/front-lights.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

const house = (windows, rooms) =>
  readBuilding({
    name: 'A house with a strip of glass',
    outline: [[0, 0], [12, 0], [12, 8], [0, 8]], // prettier-ignore
    storeys: [0, 1, 2].map(i => ({
      height: 3.5,
      rooms: rooms ?? { name: `room${i}`, use: 'office', doors: i ? [] : [{ at: [6, 0], wide: 1 }] },
    })),
    front: { wall: { surface: 'render', colour: 0xffffff }, windows: null, crown: { kind: 'none' } },
    fronts: [{ near: [6, 8], windows }],
  });

test('the panes of a window told by columns share its breadth and height, and a piece of one keeps its bars', () => {
  const lights = [{ wide: 2 }, { rows: [1, 2, 1], sash: 1 }],
    hole = { u0: 1, u1: 4, v0: 1, v1: 3 },
    panes = lightsOf(lights, hole);
  assert.deepEqual(
    panes.map(({ column, row, isSash }) => [column, row, isSash]),
    [
      [0, 0, false],
      [1, 0, false],
      [1, 1, true],
      [1, 2, false],
    ],
  );
  near(panes[0].u1, 3);
  near(panes[2].v0, 1.5);
  near(panes[2].v1, 2.5);
  const piece = lightsOf(lights, { ...hole, u0: 2, whole: [1, 4] });
  near(piece[0].u0, 2);
  near(piece[0].u1, 3);
});

test('sunk panels go down to the window below, so that a strip has one reveal from its foot to its head', () => {
  const windows = [[0.5, 0], [6, 1], [9.5, 2]].map(([v0, storey]) => ({ kind: 'window', storey, u0: 2, u1: 4, v0, v1: v0 + 2, sunk: 0.3, under: { colour: 1, sunk: true } })), // prettier-ignore
    infills = infillsOf(windows, [0, 3.5, 7, 10.5]);
  assert.deepEqual(
    infills.map(({ v0, v1 }) => [v0, v1]),
    [
      [0, 0.5],
      [2.5, 6],
      [8, 9.5],
    ],
  );
  assert.deepEqual(
    infills.map(({ sides }) => Boolean(sides & SIDE.bottom)),
    [true, false, false],
  );
  const jambs = SIDE.left + SIDE.right;
  assert.deepEqual(
    windows.map(hole => revealSides(hole, infills)),
    [jambs, jambs, jambs + SIDE.top],
  );
});

test('a strip whose windows stand across the floors is built, and each window is a hole of the rooms over and under the floor', () => {
  const plan = house({
      at: [6],
      width: 2,
      sill: 2,
      head: 0.8,
      span: 2,
      sunk: 0.3,
      under: { surface: 'paint', colour: 0x88aabb, sunk: true },
    }),
    front = plan.fronts.find(({ words }) => words.windows);
  assert.deepEqual(
    front.holes.map(({ storey }) => storey),
    [0, 1],
  );
  assert.equal(plan.walls.filter(wall => wall.front === front).flatMap(({ holes }) => holes).length, 4);
  assert.ok(buildOutside(plan).faces.faces > 0);
});

test('a window stays one before the end of an inner wall, if a post is told', () => {
  const rooms = { cut: 'x', at: [6], parts: [{ name: 'a', use: 'office', doors: [{ at: [3, 0], wide: 1 }] }, { name: 'b', use: 'office', doors: ['a'] }] }, // prettier-ignore
    holesWith = post => {
      const plan = house({ at: [6], width: 3, post }, rooms);
      return [plan.fronts.find(({ words }) => words.windows).holes.filter(({ storey }) => storey === 1), plan.fronts[0].levels];
    };
  const [plain] = holesWith(undefined);
  assert.equal(plain.length, 2);
  assert.ok(!plain[0].whole);
  const [parted, levels] = holesWith(true),
    posts = infillsOf(parted, levels);
  assert.equal(posts.length, 1);
  near(posts[0].u0, parted[0].u1);
  near(posts[0].u1, parted[1].u0);
  assert.equal(revealSides(parted[0], posts) & SIDE.right, 0);
  assert.equal(revealSides(parted[1], posts) & SIDE.left, 0);
  // a piece too narrow to stay is closed up to the jamb
  const [last] = infillsOf([{ ...parted[0], whole: parted[0].whole }], levels);
  assert.ok(last && last.sides & SIDE.right);
});

test('one window told with a list of places stands in each of them, one of them told from the right end', () => {
  const holes = planFront({ windows: { at: [{ at: [2, 5, -2], width: 1, sill: 0.5 }, 8] } }, { length: 12, levels: [0, 3] });
  assert.deepEqual(
    holes.map(({ u0, v0 }) => [u0, v0]),
    [
      [1.5, 0.5],
      [4.5, 0.5],
      [7.4, 0.9],
      [9.5, 0.5],
    ],
  );
});
