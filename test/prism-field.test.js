import assert from 'node:assert/strict';
import test from 'node:test';

import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';

const block = (x0, z0, x1, z1, y0, y1, more = {}) => ({
  points: [
    [x0, z0],
    [x0, z1],
    [x1, z1],
    [x1, z0],
  ],
  ...{ y0, y1, ...more },
});
// A room of 8 by 6 m with a doorway a metre wide in its west wall, a storey above it, and a flight of 15 steps of 0.2 m going up east along its north side.
const steps = Array.from({ length: 15 }, (_, i) =>
    block(2 + i * 0.3, 0.2, 2.3 + i * 0.3, 1.4, Math.max(0, i * 0.2 - 0.25), (i + 1) * 0.2, { floor: true }),
  ),
  house = [
    block(0, 0, 8, 6, -0.3, 0, { floor: true }),
    block(0, 0, 0.2, 2.5, 0, 3),
    block(0, 3.5, 0.2, 6, 0, 3),
    block(0, 2.5, 0.2, 3.5, 2.1, 3), // over the doorway
    block(0, 0, 8, 0.2, 0, 6),
    block(0, 5.8, 8, 6, 0, 6),
    block(7.8, 0, 8, 6, 0, 6),
    block(0, 1.4, 8, 6, 2.7, 3, { floor: true }),
    block(6.5, 0, 8, 1.4, 2.7, 3, { floor: true }),
    ...steps,
  ];

function walkerIn(prisms, ground = () => 0) {
  const spaces = createSpaces({ id: 'land', ground }),
    field = createPrismField(prisms),
    actor = createPlayer(spaces, { eye: 1.6, radius: 0.25 });
  spaces.addOverhead(field);
  return { actor, field };
}
function walk(actor, right, forward, seconds) {
  Object.assign(actor.input, { right, forward });
  for (let i = 0; i < seconds * 120; i++) actor.update(1 / 120);
}

test('a walker goes in by the doorway and by no wall', () => {
  const { actor } = walkerIn(house);
  actor.place(-2, 3, 0);
  walk(actor, 1, 0, 3);
  assert.ok(actor.player.x > 2, `through the doorway, at ${actor.player.x}`);
  for (const z of [1, 2.2, 3.9, 5]) {
    actor.place(-2, z, 0);
    walk(actor, 1, 0, 3);
    assert.ok(actor.player.x <= -0.249, `kept out at z ${z}, at ${actor.player.x}`);
  }
});

test('a walker goes up the flight to the storey above and stays under a floor otherwise', () => {
  const { actor, field } = walkerIn(house);
  actor.place(1.2, 0.8, 0);
  walk(actor, 1, 0, 3.4);
  assert.ok(Math.abs(actor.player.y - 1.6 - 3) < 0.05, `on the storey above, eyes at ${actor.player.y}`);
  actor.place(4, 4, 0);
  walk(actor, 0, 0, 0.5);
  assert.ok(Math.abs(actor.player.y - 1.6) < 0.05, `on the ground floor, eyes at ${actor.player.y}`);
  assert.equal(field.ground(4, 4, 2), 0);
  assert.equal(field.ground(4, 4, 3.5), 3);
  assert.equal(field.ground(4, 9, 3.5), -Infinity);
});

test('a corner pushes out of both its walls, and a gate only while it stands', () => {
  let isShut = true;
  const field = createPrismField([...house, block(0, 2.5, 0.2, 3.5, 0, 2.1, { stands: () => isShut })]),
    hit = { x: 0, z: 0 };
  assert.ok(field.push(7.7, 5.7, 0, 0.25, hit));
  assert.ok(hit.x <= 7.551 && hit.z <= 5.551);
  assert.ok(!field.clear(0.1, 3, 0, 0.25));
  isShut = false;
  assert.ok(field.clear(0.1, 3, 0, 0.25));
  assert.throws(() => createPrismField([]), RangeError);
});

test('a flyer is told the metres to what is nearest, under 0 within it', () => {
  const field = createPrismField(house);
  assert.ok(Math.abs(field.distance(-1, 1, 1) - 1) < 1e-9);
  assert.ok(Math.abs(field.distance(4, 1.5, 4) - 1.2) < 1e-9);
  assert.ok(Math.abs(field.distance(0.1, 1, 1) + 0.1) < 1e-9);
  assert.ok(field.distance(0.1, 1.05, 3) > 0.49);
  assert.equal(field.distance(60, 1, 60), 6);
});
