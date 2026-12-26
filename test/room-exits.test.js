import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoomExits } from 'roamwright/motion/rooms/room-exits.js';

function world(reach) {
  const visitor = { x: 0, y: 1.6, z: 0 },
    now = { space: 'inn', playing: true },
    went = [],
    exits = createRoomExits(
      { visitor, eye: () => 1.6, space: () => now.space, playing: () => now.playing, back: () => went.push('back') },
      reach,
    ),
    room = exits.roomExits(
      { x: 100, z: 0 },
      [
        { name: 'street', x: 0, z: 4 },
        { name: 'loft', x: 0, z: 4, y: 3 },
        { name: 'yard', x: 1.5, z: 4 },
      ],
      door => went.push(door.name),
    );
  return {
    now,
    went,
    exits,
    room,
    stand: (x, y, z) => Object.assign(visitor, { x: 100 + x, y: y + 1.6, z }),
  };
}

test('one leaves by the nearest door on their own floor', () => {
  const { room, exits, went, stand } = world();
  for (const [at, door] of [
    [[0.2, 0, 3.5], 'street'],
    [[1.4, 0, 3.5], 'yard'],
    [[0.2, 3, 3.5], 'loft'],
  ]) {
    room.arrive();
    stand(...at);
    room.tick();
    exits.leave();
    assert.equal(went.pop(), door);
  }
});

test('one who asks away from the doors, or in another place by then, goes back', () => {
  const { room, exits, went, stand, now } = world();
  stand(0, 0, 0);
  room.tick();
  exits.leave();
  stand(0, 0, 4);
  room.tick();
  now.space = 'cellar';
  exits.leave();
  assert.deepEqual(went, ['back', 'back']);
});

test('a room lets one out once between arrivals, and never out of a scene', () => {
  const { room, went, now } = world();
  now.playing = false;
  room.leave({ name: 'early' });
  now.playing = true;
  room.leave({ name: 'first' });
  room.leave({ name: 'second' });
  room.arrive();
  room.leave({ name: 'third' });
  assert.deepEqual(went, ['first', 'third']);
});

test('a longer reach takes in a door farther off', () => {
  for (const [reach, gone] of [
    [2, 'back'],
    [6, 'street'],
  ]) {
    const { room, exits, went, stand } = world(reach);
    stand(0, 0, 0);
    room.tick();
    exits.leave();
    assert.deepEqual(went, [gone]);
  }
});
