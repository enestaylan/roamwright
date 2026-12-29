import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { staffOf } from '../geometry/rooms/stands.js';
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
  const { things } = market.storeys[0].rooms,
    staff = staffOf(things, { looks: { meatCounter: 'butcher' } }),
    looks = staff.map(({ look }) => look),
    known = new Set(STAFF_LOOKS.map(({ name }) => name));
  assert.equal(looks.filter(look => look === 'cashier').length, 3);
  assert.equal(looks.filter(look => look === 'butcher').length, 1);
  for (const { look, spots, at } of staff) {
    assert.ok(known.has(look), look);
    for (const does of Object.keys(at)) assert.ok(does === '' || PASTIMES.includes(does), does);
    for (const [x, z] of spots) assert.ok(x > 0 && x < 26 && z > 0 && z < 20);
  }
});
