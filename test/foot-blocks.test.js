import assert from 'node:assert/strict';
import test from 'node:test';
import { solidsAround } from '../geometry/premises/around-house.js';
import { blocksOf, heightOnFloors } from '../motion/towns/foot-blocks.js';
import { createFootLayer, waysOnFoot } from '../motion/towns/foot-net.js';

const flat = () => 0,
  box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
  bars = (blocks, x, z) => blocks.some(block => Math.hypot(x - block.x, z - block.z) < block.r);

test('a wall is one long thing to walk round, a post one round, and what is broad is told by its sides', () => {
  const wall = blocksOf([{ points: box(0, 0, 6, 0.2), y0: 0, y1: 1.1 }], { heightAt: flat, room: 0.3 });
  for (let x = 0; x <= 6; x += 0.1) assert.ok(bars(wall, x, 0.35), `a gap at ${x.toFixed(1)}`);
  assert.ok(!bars(wall, 3, 0.65) && !bars(wall, 6.6, 0.1));
  assert.equal(blocksOf([{ points: box(0, 0, 0.2, 0.2), y0: 0, y1: 3 }], { heightAt: flat }).length, 1);
  const [turned] = [blocksOf([{ x: 0, z: 0, hx: 1, hz: 0.2, rot: Math.PI / 2 }], { heightAt: flat, room: 0 })];
  assert.ok(bars(turned, 0, 0.9) && !bars(turned, 0.9, 0));
  const stand = blocksOf([{ points: box(0, 0, 8, 8), y0: 0, y1: 2 }], { heightAt: flat });
  assert.ok(bars(stand, 0, 4) && bars(stand, 8, 4) && !bars(stand, 4, 4));
});

test('a roof overhead, a kerb underfoot and a floor bar nobody', () => {
  const none = [{ y0: 2.4, y1: 2.6 }, { y0: -0.3, y1: 0.12 }, { y0: 0, y1: 0.8, floor: true }]; // prettier-ignore
  for (const heights of none) assert.deepEqual(blocksOf([{ points: box(0, 0, 2, 2), ...heights }], { heightAt: flat }), []);
});

test('one stands on a landing, and under a deck only where there is room for a head', () => {
  const deck = y0 => heightOnFloors(flat, [{ points: box(0, 0, 4, 3), y0, y1: y0 + 0.3, floor: true }]);
  assert.equal(deck(0.5)(2, 1), 0.8);
  assert.equal(deck(0.5)(5, 1), 0);
  assert.equal(deck(1.4)(2, 1), 1.7);
  assert.equal(deck(3)(2, 1), 0);
});

test('a way ends before a brink on both sides and goes on over a step', () => {
  const way = { line: [[0, 0], [20, 0]], width: 3 }, // prettier-ignore
    heightAt = brink => x => (x > 10 ? brink : 0);
  assert.deepEqual(waysOnFoot([way], heightAt(0.3)), [way]);
  const [before, after, ...more] = waysOnFoot([way], heightAt(1.2));
  assert.equal(more.length, 0);
  assert.ok(before.line.at(-1)[0] < 10 && after.line[0][0] > 10 && after.width === 3);
});

test('who is pushed aside comes to stand beside a wall, not in it', () => {
  const blocks = blocksOf([{ points: box(-3, -0.1, 3, 0.1), y0: 0, y1: 1 }], { heightAt: flat }),
    { clear } = createFootLayer({ heightAt: flat, blocks });
  for (const x of [-2.9, -1, 0.3, 2.2]) {
    const at = clear({ x, z: 0.05 });
    assert.ok(Math.abs(at.z) > 0.25 || Math.abs(at.x) > 3.2, `${at.x}, ${at.z}`);
  }
});

test('the things round a house bar the way where the house stands and is turned, those whose size is told', () => {
  const plan = { outline: box(-5, -5, 5, 5), at: [100, 50], y: 2, turn: Math.PI / 2, name: 'a house' },
    around = { things: [{ thing: 'bench', places: [[8, 0, 0]] }, { thing: 'urn', places: [[9, 3, 0]] }] }, // prettier-ignore
    [bench, ...others] = solidsAround(plan, around, { bench: [2, 0.5] });
  assert.equal(others.length, 0);
  assert.equal(bench.y0, 2);
  const [xs, zs] = [0, 1].map(axis => bench.points.map(point => point[axis]));
  assert.ok(Math.abs(Math.min(...zs) - 41) < 1e-9 && Math.abs(Math.max(...zs) - 43) < 1e-9 && Math.abs(Math.max(...xs) - 100.25) < 1e-9, JSON.stringify(bench.points)); // prettier-ignore
});

test('the ends of long planters bar the path even beside smaller ones of the same kind', () => {
  const plan = { outline: box(-5, -5, 5, 5) },
    things = [
      { thing: 'tub', box: { wide: 1.5, deep: 0.8 }, places: [[8, 0, Math.PI / 2]] },
      { thing: 'tub', box: { wide: 0.6, deep: 0.6 }, places: [[10, 0, Math.PI / 2]] },
    ],
    solids = solidsAround(plan, { things }, { tub: row => [row.box.wide, row.box.deep] }),
    blocks = blocksOf(solids, { heightAt: flat });
  assert.ok(bars(blocks, 8.3, 0.72));
  assert.ok(!bars(blocks, 10.3, 0.72));
  assert.ok(!bars(blocks, 8.75, 0));
});

test('a hedge and a planted trough bar the way as wide and as high as they say, a doormat and a canopy do not', () => {
  const plan = { outline: box(-5, -5, 5, 5), y: 2 },
    things = [
      { thing: 'hedge', wide: 6, deep: 0.7, high: 0.4, places: [[12, 0]] },
      { thing: 'planter', wide: 9.6, deep: 1, high: 0.2, plant: { high: 0.4 }, places: [[12, 6]] },
      { thing: 'doormat', wide: 2, deep: 1.5, places: [[12, 9]] },
      { thing: 'step', wide: 2, deep: 1.5, high: 0.16, places: [[12, 12]] },
      { thing: 'canopy', wide: 2.6, deep: 1.1, high: 2.95, places: [[12, 15]] },
    ],
    broad = ({ points }) => Math.max(...points.map(([x]) => x)) - Math.min(...points.map(([x]) => x)),
    told = solidsAround(plan, { things }, { planter: [1.2, 0.6] });
  assert.deepEqual(told.map(solid => [broad(solid), solid.y1 - solid.y0].map(n => +n.toFixed(3))), [[6, 0.4], [9.6, 0.6]]); // prettier-ignore
});

test('named and listed places bar the same ground at the height of each seat', () => {
  const plan = { outline: box(-5, -5, 5, 5), y: 2 },
    yaw = Math.PI / 2,
    things = [
      { thing: 'seat', y: 1, places: [[7, 3, yaw]] },
      { thing: 'seat', y: 0, places: [{ x: 7, z: 3, yaw, y: 1 }] },
      { thing: 'seat', x: 7, z: 3, yaw, y: 1 },
    ],
    [first, ...others] = solidsAround(plan, { things }, { seat: [1, 0.5] });
  assert.equal(first.y0, 3);
  assert.deepEqual(others, [first, first]);
});
