// A visitor is stood out of walls and turned to what they came to see; a journey darkens, works, tells and lifts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createGuidedJourneys } from '../runtime/visitor/guided-journey.js';
import { createVisitorStand } from '../runtime/visitor/visitor-stand.js';

function visitor({ fly = false, wall = null, frame, space = {} } = {}) {
  const page = { fly },
    at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
    here = {
      ground: () => 5,
      water: true,
      waterLevel: 8,
      origin: { x: 100, z: 200 },
      spawn: { x: 100, z: 240, yaw: 1 },
      flyable: true,
      ...space,
    };
  const stand = createVisitorStand({
    page,
    body: { at, place: (x, z, yaw) => Object.assign(at, { x, z, yaw, y: 6.7, pitch: 0 }), look() {} },
    current: () => here,
    collide: (x, z) => (wall && Math.hypot(x - wall.x, z - wall.z) < 1 ? { x: wall.x + 2, z: wall.z } : null),
    setFly: on => (page.fly = on),
    arrivalHeight: 20,
    frame,
  });
  return { page, at, here, stand };
}

test('someone is stood beside a wall, not in it, and faces the point', () => {
  const { at, stand } = visitor({ wall: { x: 3, z: 0 } });
  stand.face({ x: 3, z: 0, lookX: 5, lookZ: -10 });
  assert.deepEqual([at.x, at.z, at.yaw], [5, 0, -0]);
});

test('a flyer is lifted and looks down at the point, or takes the eye’s own height, never under the water', () => {
  const { at, stand } = visitor({ fly: true });
  stand.face({ x: 0, z: 0, lookX: 0, lookZ: -40, up: 50 });
  assert.equal(at.y, 56.7);
  assert.equal(at.pitch, -Math.PI / 4);
  stand.face({ x: 0, z: 0, lookX: 0, lookZ: -40, up: { y: 2, pitch: -0.1 } });
  assert.deepEqual([at.y, at.pitch], [9.7, -0.1]);
  stand.stand({ x: 1, z: 2, yaw: 3, y: 30, pitch: 0.2, fly: true });
  assert.deepEqual(at, { x: 1, y: 30, z: 2, yaw: 3, pitch: 0.2 });
});

test('a place of a space says how it is met: a room on foot, a tower as the visitor came or as a better view has it', () => {
  const { here, stand } = visitor();
  const room = stand.spotOf(here, { off: [0, 0], h: 3 }, { flying: true });
  assert.deepEqual([room.x, Math.round(room.z * 10) / 10, room.fly], [100, 203.3, false]);
  assert.equal(stand.spotOf(here, { off: [0, 0], h: 30 }, { flying: true }).fly, true);
  assert.equal('fly' in stand.spotOf({ ...here, flyable: false }, { off: [0, 0], h: 30 }), false);
  const framed = visitor({ frame: () => ({ changed: true, x: 1, y: 2, z: 3, yaw: 4, pitch: 5, flying: true, marker: { x: 6, z: 7 } }) });
  assert.deepEqual(framed.stand.spotOf(here, { off: [0, 0] }), { x: 1, y: 2, z: 3, yaw: 4, pitch: 5, lookX: 6, lookZ: 7, fly: true });
});

test('where the eyes will be: on the ground on foot, over ground and water in flight', () => {
  const { here, stand } = visitor();
  assert.equal(stand.eyeAt(here, 0, 0, { fly: false, up: 9 }).y, 6.7);
  assert.equal(stand.eyeAt(here, 0, 0, { fly: true, up: 10 }).y, 39.7);
  assert.equal(stand.eyeAt(here, 0, 0, { fly: true, up: { y: 60 } }).y, 60);
});

function journeys() {
  const log = [],
    note =
      name =>
      (...given) =>
        void log.push([name, ...given.map(each => (each instanceof Error ? each.message : each))]);
  const made = createGuidedJourneys({
    curtain: { fadeTo: async share => note('dark')(share) },
    screen: { progress: note('bar'), done: note('done'), say: note('say') },
    failed: note('failed'),
    setOut: note('out'),
    card: { hide: note('card') },
  });
  return { log, ...made };
}

test('a journey goes step by step behind the dark and tells where one is', async () => {
  const { log, journey } = journeys();
  assert.equal(
    await journey({
      name: 'the mill',
      steps: [
        ['Going', () => log.push('go')],
        ['Making ready', () => log.push('make')],
      ],
      arrived: 'There.',
    }),
    true,
  );
  assert.deepEqual(log, [
    ['out'],
    ['bar', 1, 2, 'Going'],
    ['dark', 1],
    ['card'],
    'go',
    ['bar', 2, 2, 'Making ready'],
    'make',
    ['say', 'There.'],
    ['done'],
    ['dark', 0],
  ]);
});

test('a journey that fails is told; one that ends elsewhere leaves the bar and the dark', async () => {
  const { log, journey } = journeys();
  const lost = () => Promise.reject(new Error('no road'));
  assert.equal(await journey({ name: 'the mill', steps: [['Going', lost]], onFail: () => log.push('put right') }), false);
  assert.deepEqual(log.slice(-2), ['put right', ['failed', 'the mill', 'no road']]);
  log.length = 0;
  await journey({ name: 'the mill', steps: [['Going', () => {}]], count: 3, lifts: false });
  assert.deepEqual(log, [['out'], ['bar', 1, 3, 'Going'], ['dark', 1], ['card']]);
});
