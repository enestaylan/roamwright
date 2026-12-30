import assert from 'node:assert/strict';
import test from 'node:test';
import ankuva from '../examples/bilkent/buildings/ankuva.js';
import { kiosk } from '../examples/bilkent/ankuva/dining.js';
import market, { around } from '../examples/bilkent/buildings/meteksan.js';
import { HOUSES_WITH_PEOPLE, INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { solidsAround } from '../geometry/premises/around-house.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { createFootRoutes, footNet, islandsOf } from '../motion/towns/foot-net.js';
import { createHousePeople } from '../motion/towns/house-people.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';

test('whoever is told of in a house of Bilkent can walk to the seat: no room is left empty for want of a way', async () => {
  for (const [file, rows] of Object.entries(INDOORS_HERE)) {
    const { default: told } = await import(`../examples/bilkent/buildings/${file}.js`),
      plans = [told].flat(), // a file may hold two houses, and then its rows are a list for each
      parts = plans.flatMap((plan, i) => peopleIndoors(readBuilding(plan), Array.isArray(told) ? rows[i] : rows, { seed: 7 }));
    parts.forEach(({ ways, stays }, i) => {
      const net = footNet(ways),
        { nearest } = createFootRoutes(net),
        islands = islandsOf(net),
        cut = stays.filter(({ spots, by }) => islands.of[nearest(...(by?.[0] ?? [spots[0].x, spots[0].z])).link] !== islands.most);
      assert.equal(cut.length, 0, `${file}, storey part ${i}: ${cut.length} of ${stays.length} places cannot be reached`);
    });
  }
});

test('shoppers walking from the market to the café pass clear of terrace furniture', () => {
  const { along } = INDOORS_HERE.meteksan.find(row => row.along),
    outside = along.find(line => line.some(([x]) => x > 0)),
    start = Math.min(...around.aprons.at(-1).outline.map(([, z]) => z)),
    obstacles = solidsAround(
      { outline: market.outline },
      { things: around.things, parasols: around.parasols },
      { wovenChair: [0.6, 0.58], pottedPlant: [0.55, 0.55] },
    );
  // Clip the shopping route to the terrace, leaving shoulder room on either side.
  const walk = outside.slice(1).flatMap(([x, z], i) => {
    const [a, b] = outside[i];
    if (Math.max(z, b) < start) return [];
    const from = Math.max(start, b),
      to = Math.max(start, z);
    return [rectangleCorners((a + x) / 2, (from + to) / 2, 1.2, Math.hypot(x - a, to - from), Math.atan2(x - a, to - from))];
  });
  assert.ok(walk.length >= 2);
  for (const { points } of obstacles) for (const strip of walk) assert.ok(!rectanglesOverlap(points, strip), JSON.stringify(points));
});

test('Ankuva opens one staffed till on the arcade and two seats in the café, then closes for the night', async () => {
  const plan = { ...ankuva, at: [0, 0], turn: 0, y: 0 },
    house = HOUSES_WITH_PEOPLE.find(({ name }) => name === 'ankuva'),
    [floor] = peopleIndoors(readBuilding(plan), house.rows, { seed: 7 }),
    [[cx, cz]] = kiosk.find(({ thing }) => thing === 'swivelChair').places,
    [[x, z]] = floor.posts[0].spots,
    [customer] = floor.stays.filter(({ rest }) => rest === 'wait').flatMap(({ spots }) => spots);
  assert.equal(floor.posts.length, 1);
  assert.equal(floor.posts[0].look, 'seller');
  assert.ok(Math.hypot(cx - x, cz - z) > 0.85);
  assert.ok(customer.z < 37.4 && z > 38.15 && Math.abs(customer.x - x) < 0.5);
  const seats = floor.stays.filter(({ rest }) => rest === 'sit').flatMap(({ spots }) => spots);
  assert.equal(seats.length, 2);
  assert.ok(seats.every(({ x, z }) => x > 39 && x < 51 && z > 42.5 && z < 49));
  const doors = doorsOut(plan);
  assert.equal(doors.length, 4);
  for (const hour of [6, 16, 23]) {
    const [mall] = createHousePeople([{ middle: [65, 35], reach: 72, ...house, plan }], { hour });
    await mall.ready;
    mall.update(0.06, hour);
    assert.equal(mall.figures.length, 4);
    assert.equal(mall.figures.filter(person => person.out > 0).length, hour === 16 ? 4 : 0);
    for (const door of doors) assert.ok(mall.visibleFrom({ x: door.x + 2 * door.nx, z: door.z + 2 * door.nz, y: door.y + 1.7 }, null));
  }
});
