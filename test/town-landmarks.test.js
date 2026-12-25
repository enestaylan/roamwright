/**
 * The great buildings of a town from rows: each stands and is turned as its row says, and the town is told what stops a walker, what carries one,
 * who waits there, what burns and what grows.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes, TRS } from '../geometry/builder/primitives.js';
import { createPlantList } from '../geometry/plants/plant-garden.js';
import { weedTufts, climber } from '../geometry/towns/garden-parts.js';
import { greatGate } from '../geometry/towns/gate-parts.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createLandmarks } from '../geometry/towns/landmarks.js';
import { stone } from '../geometry/props/rock-parts.js';
import { doorSteps, drumMass, wallMass } from '../geometry/towns/stonework-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { defineKind } from '../runtime/kinds/kinds.js';

defineKind('house', 'testHall', {
  title: 'Hall for a test',
  recipe: {
    hall: { part: wallMass, wide: 12, deep: 8, high: 6, sunk: 0 },
    gate: { part: greatGate, on: 'hall.front' },
    steps: { part: doorSteps, on: 'hall.front', count: 2, rise: 0.2 },
    ivy: { part: climber, on: 'hall.back', runners: 2, high: 4 },
    weeds: { part: weedTufts, ahead: 9, count: 2, onGround: true },
  },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const { raise } = createLandmarks({
  houses,
  plots: { market: { u: 40, v: 25 } },
  plants: () => createPlantList({ frame: houses.kitFrame }),
});
// Its rows raised in a town that stands `east` metres from the middle of its world: its own stone is told in the town's metres.
function town(rows, east = 0, builders = {}) {
  const solids = [],
    kit = {
      kit: houses.kitNew(),
      grey: Object.assign(new GB(), { M: TRS(east, 0, 0, 1, 1, 1).clone() }),
      f: { world: (u, v) => [u + east, -v] },
      Y: u => u / 10, // it rises to the east
      solid: (...solid) => solids.push(solid),
      ...builders,
      ...{ sp: { decks: [] }, doors: [], workers: [], orders: [] },
    };
  raise(kit, rows, mulberry32(3));
  return { ...kit, solids };
}
const ROW = { plot: 'market', kind: 'testHall', seed: 4 };
const close = (a, b, words) => assert.ok(Math.abs(a - b) < 1e-3, `${words}: ${a}, not ${b}`);
const least = (builder, axis) => Math.min(...[...builder.p].filter((_, i) => i % 3 === axis));

test('it stands on its plot, moved and turned as its row says', () => {
  const { grey, solids } = town([{ ...ROW, turn: Math.PI / 2, ahead: 3, at: [1, 2] }]);
  close(least(grey, 0), 44 - 4, 'its back, to the west');
  close(least(grey, 2), -23 - 6, 'its north end');
  const [u, v, halfWide, halfDeep, turn] = solids[0];
  close(u, 44, 'what stops a walker');
  close(v, 23, 'what stops a walker');
  assert.deepEqual([halfWide, halfDeep, turn], [6, 4, Math.PI / 2]);
});

test('its steps, its people, its lamps and its trees are told to the town, each on the ground where it is', () => {
  const { sp, workers, doors, orders } = town([
    {
      ...ROW,
      surface: 'wood',
      waiting: [{ aside: 5, ahead: 8 }],
      lamps: [[1, 3, 4, 0]],
      fires: [[-3, 7]],
      trees: [[10, 0, 1.2]],
      lampsOn: 'gate',
    },
  ]);
  assert.deepEqual(
    sp.decks.map(({ y, surface }) => [Math.round(y * 10) / 10, surface]),
    [
      [4.2, 'wood'],
      [4.4, 'wood'],
    ],
  );
  close(workers[0].ground, 4.5, 'one who waits uphill');
  assert.equal(doors[0].lamps.length, 3, 'its own and the two of its gate');
  assert.equal(doors[0].fires.length, 1);
  const { trees } = orders.find(order => order.trees);
  close(trees[13], 5 - 0.09, 'a tree');
  assert.ok(orders.length > 1, 'its creeper is ordered too');
});

test('a standing stone goes into the rock of a town that has some, and into the near kit of one that has none', () => {
  defineKind('house', 'testDolmen', { title: 'Standing stone for a test', recipe: { menhir: { part: stone, high: 3 } } });
  const rock = new GB(),
    row = { ...ROW, kind: 'testDolmen' },
    points = kit => kit.kit.rubble.p.length;
  const rocky = town([row], 0, { rock });
  assert.ok(rock.p.length > 0);
  assert.equal(points(rocky), 0);
  assert.ok(points(town([row])) > 0);
});

test('what has sunk leans, its creeper with it, and carries nobody', () => {
  const upright = town([ROW]),
    leaning = town([{ ...ROW, settled: { depth: 0.5, axis: [0, 1], angle: 0.1 } }]);
  assert.equal(leaning.sp.decks.length, 0);
  assert.ok(Math.max(...leaning.grey.p) !== Math.max(...upright.grey.p));
  assert.equal(leaning.orders.length, upright.orders.length);
  assert.notDeepEqual(leaning.orders, upright.orders);
});

test('the mud pushed up round what has sunk lies at its foot, wherever in the world the town is', () => {
  const settled = { depth: 0.5, axis: [0, 1], angle: 0.1, joint: { height: 4 }, skirt: { width: 2, height: 0.6 } },
    { grey } = town([{ ...ROW, wide: 12, deep: 8, settled }], 5000),
    { grey: firm } = town([ROW], 5000);
  assert.ok(grey.count > firm.count, 'mud and a broken joint');
  close(grey.M.elements[12], 5000, 'the frame of the town, which it has again');
  const across = [...grey.p].filter((_, i) => i % 3 === 0);
  assert.ok(Math.min(...across) > 5040 - 12 && Math.max(...across) < 5040 + 12, `${Math.min(...across)} to ${Math.max(...across)}`);
  assert.throws(() => town([{ ...ROW, settled }]), /"wide" and "deep"/);
});

test('what stands on a wall or a roof is told how far up, and a round solid says that it is round', () => {
  defineKind('house', 'testDrum', { title: 'Drum for a test', recipe: { drum: { part: drumMass, wide: 3, high: 2, solid: true } } });
  const { grey, solids } = town([{ ...ROW, kind: 'testDrum', up: 4 }]);
  close(least(grey, 1), 8, 'its foot, four metres over the ground');
  assert.equal(solids[0][5], true);
});

test('a plot or a kind that is not there is told with the nearest name', () => {
  assert.throws(() => town([{ ...ROW, plot: 'markt' }]), /Did you mean "market"/);
  assert.throws(() => town([{ ...ROW, kind: 'testHal' }]), /testHall/);
});
