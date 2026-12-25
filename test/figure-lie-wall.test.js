import assert from 'node:assert/strict';
import test from 'node:test';
import { furnitureTop } from '../geometry/props/furniture-tops.js';
import { LOOK, people, pipeline, play, world } from './figure-stage.js';

// A body posed dead beside a step in the ground (a wall) is laid where there is room for it, not up the step's face.
const person = people();

test('a body that goes down a metre from a wall lies flat, falling where there is room', () => {
  // the top of a wall three metres up, a metre behind where the person stands: they face +z, so their head would fall back into it
  const { clock, motion } = pipeline({ ground: (x, z) => (z <= -1 ? 3 : 0) }),
    a = person(LOOK, { x: 0, z: 0 });
  a.pose = 'dead';
  play(motion, [a], 4, clock);
  assert.equal(a.fall, -1, 'fell away from the wall');
  const head = world(a.head);
  assert.ok(head.y < 0.45, `lying: the head at ${head.y}`);
  assert.ok(head.z > -0.9, `clear of the wall: the head at z ${head.z}`);
  // with a wall within reach on both sides it keeps the side it was given and lies as flat as the ground allows
  const narrow = pipeline({ ground: (x, z) => (Math.abs(z) >= 0.8 ? 3 : 0) }),
    b = person(LOOK, { x: 3, z: 0 });
  b.pose = 'dead';
  play(narrow.motion, [b], 4, narrow.clock);
  assert.equal(b.fall, 1);
  assert.ok(world(b.head).y < 0.45, `lying between walls: the head at ${world(b.head).y}`);
  // and away from any wall a body falls as it is told
  const open = pipeline(),
    c = person(LOOK, { x: 6, z: 0 });
  c.pose = 'dead';
  play(open.motion, [c], 4, open.clock);
  assert.equal(c.fall, 1);
});

test('a wall that was built there turns a fall as one in the ground does, and what is lain on or in does not', () => {
  const wall = z => furnitureTop({ x: 0, z, hx: 4, hz: 0.3, top: 3 }),
    low = furnitureTop({ x: 0, z: -1.2, hx: 4, hz: 0.3, top: 0.3 }),
    beam = furnitureTop({ x: 0, z: -1.2, hx: 4, hz: 0.3, top: 3, under: 2 }),
    bed = furnitureTop({ x: 0, z: 0, hx: 1, hz: 2.2, top: 0.5 }),
    falls = (tops, pose = 'dead', { yaw = 0, height = 0 } = {}) => {
      const { clock, motion } = pipeline({ ground: () => 0, tops: () => tops }),
        a = person(LOOK, { x: 0, z: 0, yaw });
      a.pose = pose;
      if (height) a.y = a.fixY = height;
      play(motion, [a], 4, clock);
      return a;
    };
  const by = falls([wall(-1.2)]);
  assert.equal(by.fall, -1, 'fell away from the wall');
  assert.ok(world(by.head).z > -0.9 && world(by.head).y < 0.45, 'and lies before it');
  assert.equal(falls([wall(1.2)], 'prone').fall, 1, 'face down before a wall: on the back');
  assert.equal(falls([wall(-1.2)], 'dead', { yaw: Math.PI / 2 }).fall, 1, 'beside it there is room');
  assert.equal(falls([wall(-1.2), wall(1.2)]).fall, 1, 'walls on both sides');
  assert.equal(falls([wall(-1.2)], 'lie').fall, 1, 'one laid on their back by a scene stays so');
  assert.equal(falls([wall(-1.2)], 'dead', { height: 1 }).fall, 1, 'and so does one on a bier');
  for (const [what, it] of Object.entries({ low, beam, bed })) assert.equal(falls([it]).fall, 1, what);
});
