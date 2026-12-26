// A room's shell told as rows, tiers of benches round a floor, what a fight leaves, and the things that stand about a study, a council and a tavern.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { furnish } from '../geometry/rooms/furnish.js';
import { createRoomKit } from '../geometry/rooms/room-kit.js';
import { ringTiers } from '../geometry/rooms/ring-tiers.js';
import { barricade, soakedStains, splinters } from '../geometry/rooms/room-wreck.js';

const kit = createRoomKit(),
  start = () => kit.startRoom('hall', { x: 100, z: -50 }),
  drawn = room => Object.fromEntries(Object.entries(room.B).map(([name, builder]) => [name, builder.parts(false).position ?? []]));

// The box round what a builder drew, in the room's frame.
function reach(room, name) {
  const points = drawn(room)[name],
    [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]; // prettier-ignore
  points.forEach((value, i) => {
    const own = value - [room.O.x, 0, room.O.z][i % 3];
    low[i % 3] = Math.min(low[i % 3], own);
    high[i % 3] = Math.max(high[i % 3], own);
  });
  return { low, high };
}

test('a shell of rows lays what the kit lays when it is called piece by piece', () => {
  const told = start(),
    byHand = start(),
    look = { tone: 0xb9aa8c, dado: 1, low: 0xa89878 },
    [frame] = kit.shell(told, {
      high: 3,
      look,
      walls: [
        {
          from: [-3, -2],
          to: [3, -2],
          gaps: [{ at: 2, wide: 1, high: 2.1, door: { open: 0.6 } }, { at: 4.5, wide: 1, high: 1.2, sill: 1, window: { panes: [2, 3] } }],
          panels: { high: 1 },
          posts: { at: [0.1, 5.9] },
        },
      ],
      floors: [{ x: [-3, 3], z: [-2, 2], wood: 0x5a4430 }],
      ceilings: [{ x: [-3, 3], z: [-2, 2], beams: { every: 1 } }, { x: [-3, 3], z: [-2, 2], y: 4, coffers: { every: [2, 2] } }],
    }); // prettier-ignore
  kit.boards(byHand, -3, 3, -2, 2, 0, 0x5a4430);
  const holes = [
      { at: 2, w: 1, h: 2.1, sill: 0, fill: kit.doorLeaf({ open: 0.6 }) },
      { at: 4.5, w: 1, h: 1.2, sill: 1, fill: kit.glazed({ panes: [2, 3] }) },
    ],
    wall = kit.wallRun(byHand, [-3, -2], [3, -2], 3, holes, look);
  kit.wainscot(byHand, wall, 0, wall.len, 1, holes);
  kit.posts(byHand, wall, [0.1, 5.9], 3);
  kit.beamedCeiling(byHand, -3, 3, -2, 2, 3, { every: 1 });
  kit.cofferedCeiling(byHand, -3, 3, -2, 2, 4, { every: [2, 2] });
  assert.deepEqual(frame, wall);
  assert.deepEqual(drawn(told), drawn(byHand));
  assert.deepEqual(told.solid, byHand.solid);
});

test('tiers rise away from the floor, leave their aisles free and seat people in between', () => {
  const room = start(),
    heightAt = ringTiers(room, { radius: 3, count: 2, deep: 1, high: 0.4, open: 0.7, aisles: [Math.PI] });
  assert.equal(heightAt(0, 0), 0);
  assert.equal(heightAt(0, 3.5), 0.4);
  assert.equal(heightAt(0, 4.5), 0.8);
  assert.equal(heightAt(0, 5.5), 0, 'behind them');
  assert.equal(heightAt(-3.5, 0), 0, 'the aisle');
  assert.equal(heightAt(3.5, 0), 0, 'the open side');
  assert.ok(room.solid.length > 20);
  assert.ok(
    room.solid.every(({ x, z }) => Math.abs(z + 50) > 0.3 || Math.abs(x - 100) < 3),
    'nothing bars the aisle',
  );
  assert.ok(reach(room, 'wood').high[1] > 0.8 + 0.8, 'the highest bench has its back');
});

test('what a fight leaves lies on the floor and off the stair', () => {
  const room = start();
  splinters(room, { x: [-3, 3], z: [-1, 1], count: 30, keepOff: x => x > 1 });
  soakedStains(room, { x: [-2, 2], z: [-1, 1], count: 4 });
  const wood = reach(room, 'wood');
  assert.ok(wood.low[1] >= 0 && wood.high[1] < 0.05);
  assert.ok(wood.high[0] < 1.7);
  assert.ok(reach(room, 'cloth').high[1] < 0.01);
  const barred = start();
  barricade(barred, { x: -2, yaw: Math.PI / 2, wide: 2.6, high: 2 });
  const { low, high } = reach(barred, 'wood');
  assert.ok(low[1] > -0.06 && high[1] > 1.6 && high[1] < 2.3, `from ${low[1]} to ${high[1]}`);
  assert.ok(high[2] - low[2] > 2 && high[0] - low[0] < 0.8, 'it lies across the way');
  assert.equal(barred.solid.length, 1);
});

test('the boards under a stair stop at its slope, with a door where one is told', () => {
  const room = start();
  kit.stairSkirt(room, { foot: 1.4, top: -3, rise: 3.4, side: 0, door: { from: -1.25, to: -0.5, high: 1.35 } });
  const { low, high } = reach(room, 'wood');
  assert.ok(low[1] >= 0 && high[1] < 3.4 && high[1] > 3);
  assert.ok(reach(room, 'metal').high[1] < 1.35, 'the latch is on the door');
});

test('the study, the council and the tavern have their things, each on its foot', () => {
  for (const [name, options, high] of [
    ['ladder', {}, 2.9],
    ['globe', { wide: 0.24, high: 0.36 }, 0.36],
    ['lectern', { high: 1.1 }, 1.1],
    ['slate', { wide: 0.7, high: 0.5 }, 0.5],
    ['proppedPlate', { wide: 0.3 }, 0.3],
    ['keg', {}, 0.42],
  ]) {
    const room = start();
    furnish(room, name, options);
    const boxes = Object.keys(room.B).map(stuff => reach(room, stuff)), // prettier-ignore
      [low, top] = [Math.min(...boxes.map(({ low }) => low[1])), Math.max(...boxes.map(({ high }) => high[1]))];
    assert.ok(low > -0.03 && low < 0.02, `${name} stands at ${low}`);
    assert.ok(Math.abs(top - high) < 0.09, `${name} is ${top} high`);
  }
  const lamps = start();
  kit.lamp(lamps, 'hangingGlobe', { y: 2.5, ceiling: 3.2 });
  kit.lamp(lamps, 'ringLamp', { y: 5, ceiling: 7, jets: 8 });
  assert.equal(lamps.lamps.length, 2, 'one light stands for a whole ring');
  assert.ok(reach(lamps, 'metal').high[1] > 6.9);
  const plain = start(),
    washed = start();
  furnish(plain, 'mapSheet', {});
  furnish(washed, 'mapSheet', { walls: 3, blots: 12 });
  assert.ok(drawn(washed).cloth.length > drawn(plain).cloth.length);
});
