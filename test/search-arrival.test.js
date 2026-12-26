// The end of a search: how far off one stands, who is nearest and who stands between, and how one on a roof or on the wing is met.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TROOP_UNSEEN } from '../motion/troops/troop-director.js';
import { holdsSort, nearestMember, shownMembers } from '../motion/troops/troop-find.js';
import {
  STAND_RANGES,
  beforeFlyer,
  besideAloft,
  fromRoomsMiddle,
  nearestTo,
  othersAbout,
  standRange,
  withinEdge,
} from '../runtime/search/search-arrival.js';

test('each sort of thing is looked at from its own distance, a large one from farther off', () => {
  assert.deepEqual(standRange('city'), { minDist: 12, maxDist: 24, targetHeight: 4.5 });
  assert.deepEqual(standRange('person'), { minDist: 4, maxDist: 8, targetHeight: 1.5 });
  assert.equal(standRange('animal', { large: true }).minDist, 5.5);
  assert.equal(standRange('person', { large: true }).minDist, 4);
  assert.equal(standRange('building', { large: true, ranges: STAND_RANGES.apart }).minDist, 5);
  assert.equal(standRange('ship', { ranges: STAND_RANGES.room }).maxDist, 4.8);
});

test('the nearest of many, by their own places and within reach', () => {
  const list = [
    { id: 'far', x: 9, z: 0 },
    { id: 'gone', x: 0, z: 0 },
    { id: 'near', x: 3, z: 0 },
  ];
  assert.equal(nearestTo(list, { x: 0, z: 0 }).id, 'gone');
  const seen = each => (each.id === 'gone' ? null : each);
  assert.equal(nearestTo(list, { x: 0, z: 0 }, seen).id, 'near');
  assert.equal(nearestTo(list, { x: 0, z: 0 }, seen, 2), null);
});

test('others are kept off and not looked through; the one sought is none of them', () => {
  const sought = { x: 0, z: 0 },
    others = othersAbout([sought, { x: 0, z: 4 }, { x: 90, z: 0 }], sought, 20);
  assert.equal(others.against(0.5, 4), true);
  assert.equal(others.against(0, 0), false);
  assert.equal(others.between({ x: 0, z: 8 }, sought), true);
  assert.equal(others.between({ x: 8, z: 0 }, sought), false);
});

test('a flyer is met ahead of them, someone on a roof from the first open side', () => {
  const met = beforeFlyer({ x: 0, y: 50, z: 0 }, 0, { ahead: 30, beside: 5 });
  assert.deepEqual([met.x, met.y, met.z, met.fly], [-5, 50, 30, true]);
  const beside = besideAloft({ x: 0, y: 10, z: 0 }, (x, y, z) => z < 1);
  assert.ok(beside.z < 1 && beside.y === 12.2 && beside.pitch < 0);
  assert.equal(
    besideAloft({ x: 0, y: 10, z: 0 }, () => false),
    null,
  );
});

test('a spot beyond the edge of a land is brought within it', () => {
  assert.deepEqual(withinEdge({ x: 900, z: -10 }, { cx: 100, bound: 500 }), { x: 580, z: -10 });
});

test("a spot told from a room's own middle is found in the world's metres", () => {
  const room = { origin: { x: 9000, z: 200 }, bx: 12, bz: 6 };
  assert.deepEqual(fromRoomsMiddle({ x: 3, z: -4 }, room), { x: 9003, z: 196 });
  assert.deepEqual(fromRoomsMiddle({ x: 9003, z: 196 }, room), { x: 9003, z: 196 }, 'told in them already');
  assert.deepEqual(fromRoomsMiddle({ x: 3, z: -4 }, {}), { x: 3, z: -4 });
});

test("the nearest of a troop's members is one who has come on", () => {
  const troops = [
    { spec: { body: 'spearman' }, list: [{ home: 0, ax: 30, az: 2 }, { home: 1, ax: 9, az: 9 }, { home: TROOP_UNSEEN, ax: 0, az: 1 }] }, // prettier-ignore
    { spec: { kind: 'rider', mounted: 'mare' }, list: [{ home: 0, ax: 1, az: 1 }] },
  ];
  assert.deepEqual(
    ['spearman', 'rider', 'horse'].map(sort => troops.findIndex(troop => holdsSort(troop, sort))),
    [0, 1, 1],
  );
  assert.equal(shownMembers(troops).length, 3);
  assert.deepEqual(nearestMember(troops.slice(0, 1), { x: 0, z: 0 }), { x: 9, z: 9 });
  assert.equal(nearestMember([], { x: 0, z: 0 }), null);
});
