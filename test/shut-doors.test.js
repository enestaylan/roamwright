// What a closed house shows at its door: a case and leaves before the glass, and over it a porch with its lettered board and lamps.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces, SURFACE, SURFACES, wallFrame } from '../geometry/builder/city-surface.js';
import { slabSeed } from '../geometry/builder/stuff-seeds.js';
import { closedSquares } from '../geometry/premises/closed-squares.js';
import { houseBody } from '../geometry/premises/house-body.js';
import { layPorch } from '../geometry/premises/level-decks.js';
import { layFascia } from '../geometry/premises/porch-fittings.js';
import { buildShutDoor } from '../geometry/premises/shut-doors.js';
import { textWidth } from '../geometry/towns/sign-letters.js';

const facesOf = ({ position, kind, faces }) =>
  Array.from({ length: faces }, (_, i) => ({
    surface: kind[i * 16] % SURFACES, // a worn side is of the same stuff
    corners: Array.from({ length: 4 }, (_, k) => [...position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)]),
  }));
const made = build => {
  const faces = new CityFaces();
  build(faces);
  return facesOf(faces.parts());
};
const spanOf = (list, axis) => {
  const all = list.flatMap(({ corners }) => corners.map(at => at[axis]));
  return [Math.min(...all), Math.max(...all)];
};
const near = (found, wanted, by = 1e-4) =>
  found.forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < by, `${found} is not ${wanted}`));

test('a shut door fills its hole and stays behind the face of the wall, with a pull on each leaf', () => {
  const door = leaves =>
      made(faces => {
        faces.place(wallFrame([0, 0], [10, 0], 0).frame);
        buildShutDoor(faces, { u0: 4, u1: 6, v0: 0.5, v1: 2.8 }, { thick: 0.35, reveal: 0.17, leaves });
      }),
    two = door(2);
  near(spanOf(two, 0), [4, 6]);
  near(spanOf(two, 1), [0.5, 2.8]);
  assert.ok(spanOf(two, 2)[1] <= -0.17 + 1e-6);
  const pulls = list => list.filter(({ surface }) => surface === SURFACE.steel).length / 5;
  assert.deepEqual([door(1), two].map(pulls), [1, 2]);
});

test('a door in a glazed front has its leaves in the middle and fixed panes beside them, in the frame it is told', () => {
  const door = glazed =>
      made(faces => {
        faces.place(wallFrame([0, 0], [10, 0], 0).frame);
        buildShutDoor(faces, { u0: 3, u1: 6.3, v0: 0, v1: 3.45 }, { thick: 0.35, leaves: 2, glazed });
      }),
    pullsOf = list => list.filter(({ surface }) => surface === SURFACE.steel),
    four = door({ across: 4, up: [2.4, 1.05], frame: 0xffffff });
  near(spanOf(four, 0), [3, 6.3]);
  near(spanOf(four, 1), [0, 3.45]);
  near([spanOf(pullsOf(four), 0).reduce((from, to) => (from + to) / 2)], [4.65]);
  // posts between the lights over the leaves, one at each joint
  const joints = new Set(
    four
      .filter(face => spanOf([face], 1)[0] > 2.4 && spanOf([face], 0)[1] - spanOf([face], 0)[0] < 0.06)
      .map(face => Math.round((spanOf([face], 0)[0] - 3) / 0.7975)),
  );
  assert.ok(joints.size >= 4, [...joints].join());
  assert.ok(four.length > door(undefined).length);
});

test('the doors of a closed house have leaves, as wide as it was told', () => {
  const plan = more =>
      houseBody(
        { points: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [3], colour: 0xffffff, look: 'bare', y: 0, doors: [[6, 8]], ...more }, // prettier-ignore
        { looks: { bare: { windows: null } }, groundAt: () => 0 },
      ),
    // what is as narrow as a pull is a body of its own, seen near by alone
    bodiesOf = ([{ walls, fine }]) => [walls, ...fine],
    pullsOf = more => bodiesOf(closedSquares([plan(more)])).flatMap(facesOf).filter(({ surface }) => surface === SURFACE.steel), // prettier-ignore
    apart = more => spanOf(pullsOf(more), 0).reduce((from, to) => to - from);
  assert.ok(apart({}) < 0.2, 'two leaves that meet');
  assert.ok(apart({ door: { wide: 3.2, leaves: 4 } }) > 1.4, 'two pairs');
});

test('a porch has its board on the brim it is told, the writing within it, and lamps under it', () => {
  const outline = [[0, 0], [0, 4], [6, 4], [6, 0]], // prettier-ignore
    build = more => made(faces => layPorch({ outline, under: 2.6, thick: 0.8, ...more }).build(faces)),
    count = build({}).length,
    fascia = { near: [3, 5], lines: ['CONCERT HALL', 'İZMİR'], letter: 0.2 },
    board = build({ fascia }).slice(count),
    letters = board.slice(5);
  near(spanOf(board, 0), [0, 6]);
  assert.ok(spanOf(letters, 2)[0] > 4 && spanOf(letters, 2)[1] < 4.1, 'on the side at z 4');
  const [left, right] = spanOf(letters, 0),
    [low, high] = spanOf(letters, 1);
  assert.ok(Math.abs((left + right) / 2 - 3) < 0.05 && right - left < 6);
  assert.ok(low > 2.6 && high < 3.45, `${low} to ${high}`);
  const lamps = build({ lamps: { places: [[2, 2], [4, 2]] } }).filter(({ surface }) => surface === SURFACE.lamp); // prettier-ignore
  near(spanOf(lamps, 1), [2.55, 2.6]);
  near(spanOf(lamps, 0), [1.84, 4.16]);
});

test('letters too large for a board are made as large as fits', () => {
  const lines = ['A LINE THAT IS LONG'],
    { letter } = layFascia(new CityFaces(), { from: [0, 0], to: [2, 0], low: 0, high: 1, lines, letter: 0.5 });
  assert.ok(letter < 0.5 && textWidth(lines[0]) * letter <= 2);
});

test('a porch fascia uses the joint spacing of its own panels', () => {
  const faces = new CityFaces(),
    slab = [1.2, 2.1];
  layFascia(faces, { from: [0, 0], to: [8, 0], low: 4, high: 6.1, surface: 'slabPanels', slab });
  const { kind } = faces.parts();
  assert.equal(kind[0] % SURFACES, SURFACE.slabPanels);
  assert.equal(kind[1], slabSeed(slab));
});
