import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createVeiledArrival } from '../runtime/loading/arrival-stage.js';
import { createCurtain } from '../runtime/loading/curtain.js';
import { createPassage } from '../runtime/visitor/passage.js';

const element = () => ({ style: { opacity: '' }, offsetWidth: 0 });

test('a curtain cut to is held until someone fades it, and the view is clear only once the last fade has ended', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0;
  const dark = element(),
    curtain = createCurtain({ element: () => dark, fadeMs: 100, now: () => now });
  assert.equal(curtain.isClear(), true);
  curtain.cutToBlack();
  assert.deepEqual([curtain.isDark(), curtain.isHeld(), dark.style.transition], [true, true, '']);
  const lifted = curtain.fadeTo(0);
  assert.deepEqual([curtain.isDark(), curtain.isHeld(), curtain.isClear()], [false, false, false]);
  now = 100;
  t.mock.timers.tick(100);
  await lifted;
  assert.equal(curtain.isClear(), true);
});

test('a veiled arrival draws its passes one a frame, waits for the pipelines, then draws whole frames', async () => {
  const drawn = [],
    page = { arrivalFrame: -1 };
  let left = 0,
    stopped = 0;
  const arrive = createVeiledArrival({
    page,
    isBusy: () => false,
    pipelines: { busy: () => left > 0, warm: () => (left = 4), stop: () => stopped++ },
    cardDone: async () => {},
    yieldFrame: async () => {
      drawn.push(page.arrivalFrame);
      left--;
    },
  });
  await arrive({ prepare: [() => assert.equal(page.arrivalFrame, -2)], place: () => drawn.push('placed') });
  assert.deepEqual(drawn, [-2, 'placed', 0, 1, 2, 3, 3, 3, 4, 5, 6, 6]);
  assert.deepEqual([page.arrivalFrame, stopped], [-1, 1]);
});

// A land with a hut on it, whose cellar is entered by a door inside, and a far shore.
function world(over = {}) {
  const said = [],
    times = [], // how long each message stays up, seconds
    space = (id, more) => ({ id, ground: () => 2, spawn: { x: 5, z: 6, yaw: 1, onGround: true }, ...more }),
    spaces = {
      land: space('land', { flyable: true }),
      shore: space('shore', { flyable: true }),
      hut: space('hut', { spawns: { back: { x: -5, z: 0, yaw: 2 } }, intro: 'A hut.' }),
      cellar: space('cellar'),
    },
    page = { mode: 'play', fly: true },
    at = { x: 10, y: 50, z: 20, yaw: 0.5, pitch: 0, vx: 3, vy: 0, vz: 0 };
  let here = spaces.land,
    held = false;
  const passage = createPassage({
    page,
    places: {
      spaces,
      current: () => here,
      root: spaces.land,
      isLand: id => id === 'land' || id === 'shore',
      isRoom: id => id === 'hut',
      nameOf: id => id,
      ensure: async () => {},
      show: to => (here = to),
      release: id => said.push(`let go ${id}`),
      ...over.places,
    },
    visitor: {
      at,
      eye: 1.7,
      place: (x, z, yaw) => Object.assign(at, { x, z, yaw, y: 1 }),
      look: () => {},
      setFly: on => (page.fly = on),
    },
    curtain: { fadeTo: async share => void said.push(share ? 'dark' : 'light'), isHeld: () => held },
    screen: {
      clear: () => {},
      progress: (_step, _steps, text) => said.push(text),
      done: () => said.push('done'),
      handOn: () => said.push('handed on'),
      say(text, seconds) {
        said.push(text);
        times.push(seconds);
      },
    },
    stageArrival: async ({ place }) => place(),
  });
  return { at, here: () => here.id, hold: on => (held = on), page, passage, said, times };
}
const settled = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)));

test('a room is entered behind the dark and left for the spot the visitor stood on', async () => {
  const { at, here, page, passage, said } = world();
  await passage.enter('hut');
  assert.deepEqual([here(), at.x, at.y, page.fly, page.mode], ['hut', 5, 3.7, false, 'play']);
  assert.deepEqual(said.splice(0), ['Entering hut', 'dark', 'Preparing hut', 'let go land', 'A hut.', 'done', 'light']);
  passage.leave();
  await settled();
  assert.deepEqual([here(), at.x, at.y, at.vx, page.fly], ['land', 10, 50, 0, true]);
});

test('the words read on arrival can be the world’s own, and stay up as long as they take to read', async () => {
  const words = 'Whose hut this was. '.repeat(20),
    { passage, said, times } = world({ places: { openingOf: id => (id === 'hut' ? words : undefined) } });
  await passage.enter('hut');
  await passage.enter('cellar');
  assert.deepEqual([said.includes(words), said.includes('A hut.')], [true, false]);
  assert.ok(times[0] > 15 && times[1] < 5);
  await passage.enter('hut');
  said.length = 0;
  passage.leave();
  await settled();
  assert.ok(said.includes('')); // and are gone with the place they tell of
});

test('a door through a second room leads back out by the way in', async () => {
  const { at, here, passage } = world();
  await passage.enter('hut', { at: 'back' });
  assert.equal(at.x, -5);
  await passage.enter('cellar', { out: { x: 7, y: 8, z: 9, yaw: 0 } });
  passage.leave();
  await settled();
  assert.deepEqual([here(), at.x, at.y, at.z], ['hut', 7, 8, 9]);
  passage.leaveTo(1, 2, 3, 4);
  await settled();
  assert.deepEqual([here(), at.x, at.yaw], ['land', 1, 4]);
});

test('another land is left for the root land, and nothing is entered while a scene plays', async () => {
  const { at, here, page, passage } = world();
  passage.enterLand('shore');
  at.x = 99;
  passage.leave();
  await settled();
  assert.deepEqual([here(), at.x], ['land', 10]);
  page.mode = 'scene';
  let stood = 0;
  await passage.enter('hut', { stand: () => stood++ });
  assert.deepEqual([here(), stood], ['land', 1]);
});

test('a space that cannot be built gives the screen back and fails the journey', async () => {
  const { here, page, passage, said } = world({ places: { ensure: () => Promise.reject(new Error('no walls')) } });
  await assert.rejects(passage.enter('hut'), /no walls/);
  assert.deepEqual([here(), page.mode, said.at(-1)], ['land', 'play', 'light']);
});

test('behind a dark that was cut to, the space the visitor is in only opens its view', async () => {
  const { hold, passage, said } = world();
  hold(true);
  await passage.enter('land');
  assert.deepEqual(said.at(-1), 'light');
  assert.ok(said.includes('Entering land'));
});

test('a page that opens inside a space has fetched its opening words before it says them', async () => {
  let fetched;
  const { hold, passage, said } = world({
    places: { ensure: async () => void (fetched = 'Whose land this is.'), openingOf: () => fetched },
  });
  hold(true);
  await passage.enter('land');
  assert.ok(said.includes('Whose land this is.'));
});
