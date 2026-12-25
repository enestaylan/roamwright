// The carriageway of a town's street kept for its carts, and the people of the town on the footways beside it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CARTWAY, cartway, followRoutine, keepOffCartway, pacer, stander, walkFootways } from 'roamwright/motion/index.js';

const still = () => 0.5,
  open = () => true;
// a street along x, its houses' walls 6 m from the middle
const street = cartway([
    [-200, 0],
    [0, 0],
    [200, 0],
  ]),
  walls = (x, z) => Math.abs(z) < 6 - CARTWAY.body;

test('nearest tells how far a place lies from the middle and on which side', () => {
  const right = { ...street.nearest(10, 3) };
  assert.ok(Math.abs(right.d - 3) < 1e-9 && Math.abs(right.side - 3) < 1e-9, 'going towards +x, +z is on the right');
  assert.ok(Math.abs(street.nearest(-150, -2).side + 2) < 1e-9);
  assert.equal(street.nearest(0, CARTWAY.reach + 0.1), null);
});

test('nobody stands or walks in the carriageway, and those it does not touch are left alone', () => {
  const across = pacer([20, -30], [20, 12], { pace: 1, random: still }),
    beside = pacer([0, 4], [30, 4], { pace: 1, random: still }),
    folk = [across, beside, pacer([0, 1], [30, 1], { pace: 1, random: still }), stander(50, -0.4, 0, still, { role: 'talk' })],
    before = { ...beside };
  assert.deepEqual(keepOffCartway(folk, street, walls), []);
  assert.deepEqual(beside, before);
  assert.ok(across.az === -30 && across.bz <= -CARTWAY.half && across.bz > -4, 'the walk ends short of the road, on its longer side');
  for (const g of folk.slice(1)) for (const z of [g.az, g.bz]) assert.ok(Math.abs(z) >= CARTWAY.half && walls(0, z), `someone at ${z}`);
  assert.ok(folk[3].az < 0, 'set aside to the nearer footway');
});

test('those with no room beside a narrow street are given back', () => {
  const folk = [pacer([0, 1], [30, 1], { pace: 1, random: still }), stander(50, -0.4, 0, still)];
  assert.deepEqual(
    keepOffCartway(folk, street, (x, z) => Math.abs(z) < 2.7),
    folk,
  );
});

test('the footways carry people out through the gate and home, none ever in the carriageway or in another', () => {
  const [turnedOut, onFootway, far] = [
      pacer([150, 0], [180, 0], { pace: 1, random: still, halt: 3 }),
      stander(20, 3, 0, still, { role: 'talk' }),
      stander(20, 5, 0, still),
    ],
    walkers = Array.from({ length: 30 }, (_, i) => pacer([90 + i, 5], [120, 5], { pace: 1, random: still })),
    folk = [turnedOut, onFootway, far, ...walkers],
    sent = walkFootways(folk, street, { gate: [0, 0], clearAt: walls, first: [turnedOut] }),
    going = folk.filter(g => g.legs);
  assert.equal(sent, 2 * CARTWAY.people);
  assert.equal(going.length, sent);
  assert.ok(turnedOut.legs && onFootway.legs && !far.legs, 'whoever stood on the footway walks it; one clear of it stays');
  assert.ok(
    walkers.slice(16).every(g => !g.legs),
    'the nearest walkers make up the number',
  );
  const at = {},
    places = going.map(() => [0, 0]),
    through = new Set();
  for (let t = 0; t < going[0].T; t += 1) {
    places.forEach((p, i) => {
      followRoutine(going[i], t, at);
      assert.ok(at.speed > 0, 'nobody halts in the gate');
      p[0] = at.x;
      p[1] = at.z;
      if (Math.abs(at.x) < 2) through.add(i);
      assert.ok(Math.abs(at.z) >= CARTWAY.half && walls(at.x, at.z));
    });
    for (let i = 0; i < sent; i++)
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1]) > 0.49, `${i} meets ${j}`);
  }
  assert.equal(through.size, sent, 'all of them pass the gate');
  assert.equal(walkFootways(walkers.slice(20), street, { gate: [0, 0], clearAt: () => false }), 0, 'a walled-up gate sends nobody');
  assert.deepEqual(keepOffCartway(going, street, open), [], 'people on routines keep them');
});
