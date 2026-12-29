import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { STAFF_LOOKS } from '../geometry/people/looks-staff.js';
import { PASTIMES } from '../motion/people/pastimes.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { alongShelf } from '../motion/towns/place-settling.js';
import { FORMS } from './market-hall-plan.js';

const { market } = FORMS,
  // from the way in behind the tills to the aisles, along each, and back through the tills
  AISLES = [
    [[4, 19.4], [4, 17], [5.2, 12.2], [22.8, 12.2]], // prettier-ignore
    [[5.2, 12.2], [5.2, 2.2], [22.8, 2.2]], // prettier-ignore
    [[5.2, 5.6], [17, 5.6]], // prettier-ignore
    [[5.2, 8.8], [22.8, 8.8]], // prettier-ignore
    [[22.8, 2.2], [22.8, 12.2]], // prettier-ignore
    [[4, 18.4], [18, 18.4]], // prettier-ignore
  ],
  rows = [{ room: 'hall', does: 'shop', share: 0.4, ways: AISLES }],
  building = readBuilding(market),
  [options] = peopleIndoors(building, rows, { seed: 4 });

test('shoppers stand before what they choose, clear of everything, and wait at each till', () => {
  assert.ok(options.stays.length > 30, `${options.stays.length} places to stand`);
  assert.equal(options.queues.length, 3);
  for (const { spots, at, rest } of options.stays) {
    assert.equal(rest, 'wait');
    for (const does of Object.keys(at)) assert.ok(does === 'rest' || PASTIMES.includes(does), does);
    for (const { x, z } of spots) assert.ok(options.isFree(x, z), `${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
});

test('they take a basket, push a trolley, wait their turn, pay, and leave with a bag', () => {
  const people = createPlacePeople({ ...options, count: 60, hour: 12 }),
    seen = new Set();
  let paid = 0,
    inShelves = 0,
    steps = 0;
  for (let i = 0; i < 12000; i++) {
    people.update(1 / 20, 12);
    paid = Math.max(paid, people.told().queueing);
    for (const { at, out, ax, az, speed } of people.figures) {
      if (out !== 1) continue;
      seen.add(at);
      steps++;
      if (speed > 0.2 && !options.isFree(ax, az)) inShelves++;
    }
  }
  for (const what of ['push', 'basket', 'choose', 'carry']) assert.ok(seen.has(what), `nobody has ${what}; seen ${[...seen].join(', ')}`);
  assert.ok(paid > 0, 'nobody ever waited at a till');
  assert.ok(inShelves / steps < 0.01, `${((100 * inShelves) / steps).toFixed(1)} % of the steps are inside a thing`);
});

test('a trolley stands along the shelf, away from a friend', () => {
  const shelf = { x: 0, z: 0, yaw: 0, reach: [0.3, 5] }, // they look to +z, their left is +x
    one = alongShelf(shelf, 0.2);
  assert.ok(Math.abs(Math.sin(one.yaw) - 1) < 1e-9, 'to +x, where the shelf goes on');
  assert.equal(one.beside, -1);
  assert.ok(one.z < -0.1);
  assert.ok(Math.sin(alongShelf(shelf, 0.2, { x: 0.8, z: 0 }).yaw) < -0.99, 'a friend on that side turns it round');
});

test('each counter and till has somebody of its trade behind it', () => {
  const staff = options.posts,
    looks = staff.map(({ look }) => look),
    known = new Set(STAFF_LOOKS.map(({ name }) => name));
  assert.equal(looks.filter(look => look === 'cashier').length, 3);
  assert.equal(looks.filter(look => look === 'butcher').length, 2, 'at the meat and at the fish');
  for (const { look, spots, at } of staff) {
    assert.ok(known.has(look), look);
    for (const does of Object.keys(at)) assert.ok(does === '' || PASTIMES.includes(does), does);
    for (const [x, z] of spots) assert.ok(x > 0 && x < 26 && z > 0 && z < 20);
  }
});

test('separate shops keep their own cashiers, lines, hours and shoppers along their aisles', () => {
  const shops = ['east', 'west'].map((name, i) => {
    const x = 6 + i * 12;
    return {
      name,
      doors: [{ at: [x, 12] }],
      things: [
        { thing: 'checkout', places: [[x, 8, -Math.PI / 2]] },
        { thing: 'displayShelves', places: [[x, 2, 0]], wide: 4 },
      ],
    };
  });
  const row = readBuilding({
    name: 'Shops',
    outline: [[0, 0], [0, 12], [24, 12], [24, 0]], // prettier-ignore
    storeys: [{ height: 4, rooms: { cut: 'x', at: [12], parts: shops } }],
  });
  const parts = peopleIndoors(
    row,
    shops.map(({ name }, i) => ({
      room: name,
      does: 'shop',
      many: 1,
      hours: [
        [9, i],
        [12, 1],
      ],
      ways: [[[6 + 12 * i, 12], [6 + 12 * i, 4]]], // prettier-ignore
    })),
  );
  assert.equal(parts.length, 2);
  for (const part of parts) {
    const side = x => Number(x > 12),
      own = side(part.doors[0].x);
    assert.equal(part.posts.length, 1);
    assert.equal(part.queues.length, 1);
    assert.equal(side(part.posts[0].spots[0][0]), own);
    assert.equal(side(part.queues[0].line[0][0]), own);
    assert.equal(part.count, 1);
    assert.equal(part.day.out.find(([hour]) => hour === 9)[1], own);
  }
});
