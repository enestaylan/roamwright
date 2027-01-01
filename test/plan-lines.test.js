// A house's round end and its stepped front as corners of a plan, and the rows of a front in a frame of bays.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { framedBays } from '../geometry/premises/framed-bays.js';
import { roundEnd, steppedLine } from '../geometry/premises/plan-lines.js';

test('the corners of a round end lie on its arc, and broad bays end where fine ones do', () => {
  const end = roundEnd({ x: 3, z: -2, radius: 12, first: 90, bay: 6, bays: 15 });
  for (const [x, z] of end.corners()) assert.ok(Math.abs(Math.hypot(x - 3, z + 2) - 12) < 0.002);
  assert.deepEqual(end.corner(0), [15, -2]);
  assert.deepEqual(end.corner(15), [3, -14]);
  assert.deepEqual(end.every(2), [0, 1, 3, 5, 7, 9, 11, 13, 15]);
  assert.equal(end.corners(end.every(2), 3, 9).length, 4);
  assert.deepEqual(end.middle(4), end.middle(4, 5));
});

test('a stepped front goes round its piers, and an end within a pier lies on its face', () => {
  const front = { face: -5, out: -6, piers: [[-2, -4], [-8, -10]] }; // prettier-ignore
  assert.deepEqual(steppedLine({ ...front, from: 0, to: -6 }), [[0, -5], [-2, -5], [-2, -6], [-4, -6], [-4, -5], [-6, -5]]); // prettier-ignore
  assert.deepEqual(steppedLine({ ...front, from: -3, to: -9 }), [[-3, -6], [-4, -6], [-4, -5], [-8, -5], [-8, -6], [-9, -6]]); // prettier-ignore
});

test('a front in a frame has windows only where it stands free', () => {
  const [whole, top] = framedBays([0, 0], { long: 20, bays: 5, top: 3, cellars: 1, free: [0, 10] });
  assert.deepEqual(whole.windows.at, [2, 6]);
  assert.equal(whole.piers.to, 2);
  assert.deepEqual(top.storeys, [3]);
  assert.ok(top.windows.at.every(at => at < 10));
});

const bars = 0x343539;
function gallery({ pier, panel, color, frame } = {}) {
  const door = { at: [6, 0], wide: 1, glazed: { wide: 3, frame }, look: { color } };
  return readBuilding({
    name: 'Gallery',
    outline: [
      [0, 0],
      [0, 8],
      [12, 8],
      [12, 0],
    ],
    front: { windows: { frame: bars } },
    fronts: framedBays([6, 8], { long: 12, bays: 4, top: 1, frame: pier, panel }),
    storeys: [
      { height: 3.4, rooms: { name: 'hall', doors: [door] } },
      { height: 3.4, rooms: { name: 'loft' } },
    ],
  });
}

test('bay piers, panels and window bars keep their own finishes through both storeys', () => {
  const pier = 0x81634b,
    panel = 0xdedcd2;
  const framed = front => front.words.piers;
  const court = gallery({ pier, panel }).fronts.find(framed),
    plain = gallery().fronts.find(framed);
  const [lower, upper] = court.own;
  assert.equal(lower.piers.colour, pier);
  assert.equal(lower.windows.under.colour, panel);
  assert.equal(upper.fins.colour, panel);
  assert.equal(upper.windows.under, null);
  assert.equal(plain.words.piers.colour, 0x77715c);
  assert.equal(plain.words.fins.colour, 0xe2e4e6);
  const openings = front => front.holes.map(({ storey, u0, u1, v0, v1 }) => [storey, u0, u1, v0, v1]);
  assert.deepEqual(openings(court), openings(plain));
  for (const storey of [0, 1]) {
    assert.ok(court.holes.some(hole => hole.storey === storey));
  }
  for (const hole of court.holes) assert.equal(hole.frame, bars);
});

test('a glazed entrance takes the leaf colour unless the fixed bars have their own', () => {
  function entrance(color, frame) {
    const house = gallery({ color, frame });
    const { still, moving } = hangDoor(house.doors[0], house);
    return { bars: still.metal.parts().color, leaf: moving[0].parts.metal.parts().color };
  }
  const green = 0x244035,
    brown = 0x81462d;
  const plain = entrance(brown),
    painted = entrance(green),
    split = entrance(brown, green);
  assert.notDeepEqual(plain.bars, painted.bars);
  assert.notDeepEqual(plain.leaf, painted.leaf);
  assert.deepEqual(split.bars, painted.bars);
  assert.deepEqual(split.leaf, plain.leaf);
});
