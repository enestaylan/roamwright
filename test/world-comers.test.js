import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cityHouseJobs, orderStreetThings } from '../geometry/towns/city-house-jobs.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { createWorldComers } from '../motion/visitor/world-comers.js';

// Sixty squares of a street forty metres apart, whose things a worker makes in a turn.
function street() {
  const held = new Map(),
    { fittings } = planQuarter({ seed: 7 }),
    leg = fittings.items[0].leg,
    items = fittings.items.filter(item => item.leg === leg),
    things = orderStreetThings({ run: async (name, given) => cityHouseJobs()[name](structuredClone(given)) }),
    comers = createWorldComers(),
    { near } = comers.add(
      Array.from({ length: 60 }, (_, i) => ({
        ...{ x: i * 40, y: 0, z: 0, radius: 28, reach: () => 260 },
        make: () => things(items),
        stand(parts, isShown) {
          assert.ok(parts.faces > 0);
          held.set(i, isShown);
          return { show: is => held.set(i, is), letGo: () => held.delete(i) };
        },
      })),
    );
  return { comers, held, near };
}
const turns = async (comers, x, times = 60) => {
  for (let i = 0; i < times; i++) {
    comers.follow(1 / 60, { x, y: 1.7, z: 0 });
    await new Promise(setImmediate);
  }
};

test('the things of a street are made as one comes near, stand before they are within reach, and are let go behind', async () => {
  const { comers, held, near } = street();
  await turns(comers, 0);
  assert.ok(held.size >= 8 && held.size <= 10, `${held.size} squares of sixty`);
  for (let i = 0; i < 900; i++) {
    await turns(comers, i * 2, 1); // 120 m a second, as fast as anybody flies
    if (i > 30)
      assert.ok(
        near().every(({ stands }) => stands),
        `${i * 2} m`,
      );
    assert.ok(held.size <= 32, `${held.size} at ${i * 2} m`);
  }
});

test('what is about to come into view goes before all else the workers have to do', async () => {
  let isHurrying = false;
  const asked = [],
    comers = createWorldComers({ hurry: ask => ((isHurrying = true), [ask(), (isHurrying = false)][0]) });
  comers.add([
    { x: 100, y: 0, z: 0, radius: 1, reach: () => 60, make: () => asked.push(isHurrying), stand: () => ({ show() {}, letGo() {} }) },
  ]);
  await turns(comers, 0, 2);
  assert.deepEqual(asked, [true]);
});

test('who is set down far off finds the things of its streets there, and nobody waits where they stand already', async () => {
  const { comers, held, near } = street();
  await turns(comers, 0);
  const ready = comers.readyBefore({ x: 2000, z: 0 });
  let isReady = false;
  void ready.then(() => (isReady = true));
  await turns(comers, 0, 1);
  assert.equal(isReady, false);
  await turns(comers, 0);
  assert.equal(isReady, true);
  await turns(comers, 2000, 1);
  assert.ok(near().length > 10 && near().every(({ stands }) => stands));
  assert.equal([...held.values()].filter(Boolean).length, near().length);
  assert.equal(comers.readyBefore({ x: 2000, z: 0 }), null);
});

test('a place somebody may go to is made while they are still elsewhere, so that nobody waits', async () => {
  const { comers } = street();
  await turns(comers, 0);
  comers.foresee({ x: 2000, z: 0 });
  await turns(comers, 0, 40);
  assert.equal(comers.readyBefore({ x: 2000, z: 0 }), null);
});

test('who is set down looking one way waits for what lies there, and the rest comes at once after', async () => {
  const { comers, near } = street(),
    eye = { x: 2000, z: 0 };
  await turns(comers, 0);
  let isReady = false;
  void comers.readyBefore({ ...eye, look: { x: 2100, z: 0 } }).then(() => (isReady = true));
  while (!isReady) await turns(comers, 0, 1);
  comers.follow(0, { ...eye, y: 1.7 });
  const [before, behind] = [near().filter(({ x }) => x > 1980), near().filter(({ x }) => x < 1960)];
  assert.ok(before.length > 5 && before.every(({ stands }) => stands));
  assert.ok(behind.length > 3 && !behind.every(({ stands }) => stands), 'nobody waited for what is behind them');
  await turns(comers, 2000, 30);
  assert.ok(near().every(({ stands }) => stands));
});

test('what people rest at near by is made before all that only fills the view, however deep within its reach that is', () => {
  const asked = [],
    comers = createWorldComers(),
    row = (name, x, more) => ({
      x,
      y: 0,
      z: 0,
      radius: 1,
      reach: () => 400,
      make: () => new Promise(() => asked.push(name)),
      stand: () => null,
      ...more,
    });
  comers.add([
    ...[3, 4, 5, 6].map(x => row('hedge', x)),
    row('far chairs', 200, { holds: () => true }),
    row('chairs', 20, { reach: () => 90, holds: () => true }),
  ]);
  comers.follow(1 / 60, { x: 0, y: 1.7, z: 0 });
  assert.equal(asked[0], 'chairs');
  assert.ok(!asked.includes('far chairs'));
});

test('nobody is shown a place before what stands there is drawn too', async () => {
  let draw;
  const comers = createWorldComers(),
    porch = {
      ...{ x: 40, y: 0, z: 0, radius: 5, awaited: 60, reach: () => 100, make: () => ({}) },
      stand: (_, _isShown, _place, isAwaited) => {
        assert.ok(isAwaited);
        return { ready: new Promise(done => (draw = done)), show() {}, letGo() {} };
      },
    };
  comers.add([porch]);
  let isReady = false;
  const waits = comers.readyBefore({ x: 0, z: 0, look: { x: 40, z: 0 } }).then(() => (isReady = true));
  await turns(comers, 900, 10);
  assert.ok(draw && !isReady);
  draw();
  await waits;
  assert.equal(comers.readyBefore({ x: 0, z: 0, look: { x: 40, z: 0 } }), null);
});

test('who is set down somewhere does not wait long for what stands far off there, but does for what is close', async t => {
  const answers = [],
    comers = createWorldComers(),
    row = x => ({
      ...{ x, y: 0, z: 0, radius: 2, reach: () => 260 },
      make: () => new Promise(done => answers.push([x, done])),
      stand: () => ({ show() {}, letGo() {} }),
    });
  comers.add([row(30), row(200)]);
  let [isReady, now] = [false, performance.now()];
  t.mock.method(performance, 'now', () => now);
  const waits = comers.readyBefore({ x: 0, z: 0, look: { x: 40, z: 0 } }).then(() => (isReady = true)),
    go = async () => {
      for (let i = 0; i < 5; i++, now += 400) await turns(comers, 900, 3);
    };
  await go();
  assert.ok(!isReady, 'the close one still lacks');
  answers.find(([x]) => x === 30)[1]({});
  await go();
  await waits;
  assert.ok(isReady);
});

test('who is set down before a house waits for what they see in it, but a second at most', async () => {
  const comers = createWorldComers(),
    asked = [],
    wait = async readyFor => {
      const { drop } = comers.add([
          { x: 0, y: 0, z: 0, radius: 5, reach: () => 60, make: () => 1, stand: () => ({ show() {}, letGo() {}, readyFor }) },
        ]),
        began = performance.now();
      await comers.readyBefore({ x: 0, y: 1.7, z: 14, look: { x: 0, z: 0 } });
      drop();
      return performance.now() - began;
    };
  await wait(place => asked.push([place.x, place.z, place.look.z]) > 5);
  assert.equal(asked.length, 6);
  assert.deepEqual(asked[0], [0, 14, -14]);
  const waited = await wait(() => false);
  assert.ok(waited > 900 && waited < 3000, `${waited} ms`);
});

test('what is only seen within a house holds nobody up for more than a second either', async () => {
  const comers = createWorldComers(),
    began = performance.now();
  comers.add([
    {
      x: 0,
      y: 0,
      z: 0,
      radius: 5,
      reach: () => 60,
      isWithin: true,
      make: () => new Promise(() => {}),
      stand: () => ({ show() {}, letGo() {} }),
    },
  ]);
  await comers.readyBefore({ x: 0, y: 1.7, z: 14, look: { x: 0, z: 0 } });
  assert.ok(performance.now() - began < 3000);
});

test('but whoever is set down within that house waits until all is there that they see', async () => {
  const comers = createWorldComers(),
    began = performance.now();
  let isMade = false;
  comers.add([
    {
      ...{ x: 0, y: 0, z: 0, radius: 5, reach: () => 60, isWithin: true, contains: ({ z }) => z < 4 },
      make: () => new Promise(resolve => setTimeout(resolve, 1200)),
      stand: () => ({ show() {}, letGo() {}, readyFor: () => (isMade ||= performance.now() - began > 1900) }),
    },
  ]);
  assert.ok(comers.isWithin({ x: 0, y: 1.7, z: 0 }) && !comers.isWithin({ x: 0, y: 1.7, z: 9 }));
  await comers.readyBefore({ x: 0, y: 1.7, z: 0, look: { x: 0, z: 9 } });
  assert.ok(isMade, 'its walls and what stands in the room');
});
