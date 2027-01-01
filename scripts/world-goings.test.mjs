import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldArrivals } from '../rendering/world/world-arrivals.js';
import { clearSample, doorsFlownAt, heldWalkers, standForSample } from './world-goings.mjs';

test('who goes on the spot is told, but nobody on a page that stutters', async t => {
  const own = ['window', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout'].map(name => [name, globalThis[name]]);
  t.after(() => own.forEach(([name, was]) => (globalThis[name] = was)));
  const held = { ax: 4, az: 2, out: 1, speed: 1.2 },
    runner = { ...held, ax: 7, onBelt: true, speed: 2.4 },
    goes = { ax: 0, az: 0, out: 1, speed: 1.2 };
  globalThis.window = { world: { people: { movers: [{ figures: [held, runner, goes] }] } } };
  let draw = null;
  globalThis.requestAnimationFrame = next => ((draw = next), 1);
  globalThis.cancelAnimationFrame = () => (draw = null);
  // time as the page tells it: each wait draws its pictures and takes who walks a little on
  const pictures = perSecond => {
    globalThis.setTimeout = (comes, ms) => {
      for (let i = 0; i < Math.round((perSecond * ms) / 1000); i++) draw?.();
      goes.ax += (1.2 * ms) / 1000;
      queueMicrotask(comes);
    };
  };
  pictures(60);
  assert.deepEqual(await heldWalkers({ seconds: 3 }), ['4.0, 2.0']);
  runner.onBelt = false;
  assert.deepEqual(await heldWalkers({ seconds: 3 }), ['4.0, 2.0', '7.0, 2.0']);
  pictures(5);
  assert.deepEqual(await heldWalkers({ seconds: 3 }), []);
  assert.equal(draw, null, 'it counts on after its end');
});

test('a low door to an adjoining room admits a flyer, a blocked one does not', async t => {
  const player = {},
    door = { isOuter: true, b: null, x: 0, z: 0, y: 2, nx: 1, nz: 0, high: 2.05, wide: 0.9 },
    building = { name: 'hall', at: [3, 8], turn: Math.PI / 2, y: 1, doors: [door] };
  let time = 0,
    held = false,
    blocked = false;
  const globals = {
    window: {
      world: { premises: { buildings: [{ building }] }, visitor: { player, begin() {}, end() {} } },
      dispatchEvent: ({ type }) => (held = type === 'keydown'),
    },
    KeyboardEvent: class {
      constructor(type) {
        this.type = type;
      }
    },
    requestAnimationFrame: draw => {
      time += 20;
      // A room less than two metres deep on either side, a low lintel, and an obstruction on the way in only.
      if (held && Math.abs(player.z - 8) < 2 && player.y > 3 && player.y <= 3 + door.high - 0.35 && !(blocked && player.z < 8)) {
        player.z -= Math.cos(player.yaw) * 0.1;
      }
      queueMicrotask(draw);
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => (old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name)));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  t.mock.method(performance, 'now', () => time);
  const fly = () => doorsFlownAt({ many: 1, seed: 1 });
  assert.deepEqual(await fly(), []);
  blocked = true;
  assert.deepEqual(await fly(), ['hall (3.0, 8.0)']);
  assert.equal(held, false);
});

test('a sample waits for the named lookout’s country and then its materials, but a street and a spot need neither', async t => {
  const previous = globalThis.window;
  t.after(() => (globalThis.window = previous));
  const country = Promise.withResolvers(),
    materials = Promise.withResolvers(),
    seen = [],
    eye = [1, 3, 7],
    look = [9, 1, 4],
    view = { name: 'ridge', place: 'The ridge', eye, look, usual: 64, fov: 16, within: 1000 },
    camera = { position: { set: (...at) => seen.push(at) }, updateProjectionMatrix() {}, lookAt() {} },
    world = {
      camera,
      views: { standAt: row => row },
      ground: () => 0,
      comers: { readyBefore: () => null },
      farLand: { beforeView: () => country.promise },
      newcomers: { whenLinked: () => materials.promise },
    };
  globalThis.window = { world };
  world.readyBefore = createWorldArrivals(world, { places: [{ name: view.place, sight: look }], isOpening: () => false }).readyBefore;

  const stood = standForSample(view);
  await new Promise(setImmediate);
  assert.deepEqual(seen, [], 'the camera moved before the country arrived');
  country.resolve();
  await new Promise(setImmediate);
  assert.deepEqual(seen, [], 'the trees are still hidden');
  materials.resolve();
  await stood;
  assert.deepEqual(seen, [eye]);
  assert.equal(camera.fov, 16);

  world.farLand.beforeView = () => assert.fail('no sight here');
  await standForSample({ ...view, place: 'Lane' });
  await standForSample({ eye, look, banks: [[8, 4]], usual: 64, within: 1000 });
  assert.equal(camera.fov, 64);
  assert.deepEqual(seen, [eye, eye, eye]);
  world.readyBefore = () => new Promise(() => {});
  await assert.rejects(standForSample({ ...view, within: 1 }), /ridge.*1 ms/);
  assert.equal(seen.length, 3);
});

test('a ground sample clears branches and beds without moving an authored or high view', async t => {
  const previous = globalThis.window;
  t.after(() => (globalThis.window = previous));
  const seen = [],
    prepared = [],
    eye = [0, 1.8, 0],
    look = [0, 2, 15],
    spot = { name: 'path', eye, look, banks: [[10, 0]], usual: 65, within: 1000 },
    world = {
      camera: {
        position: { set: (...at) => seen.push(at) },
        updateProjectionMatrix() {},
        lookAt(...to) {
          assert.deepEqual(to, look);
        },
      },
      ground: () => 0,
      views: { standAt: row => row },
      readyBefore: ({ x, y, z }) => {
        prepared.push([x, y, z]);
      },
      spaces: { solids: { distance: () => Infinity } },
    };
  globalThis.window = { world };
  await standForSample(spot);
  assert.deepEqual(seen.at(-1), eye);
  world.addresses = { isFree: (x, z, room, gone) => gone === 0 || Math.hypot(x, z - 2) >= room };
  await standForSample(spot);
  assert.notDeepEqual(seen.at(-1), eye);
  world.addresses.isFree = () => true;
  world.land = { told: Promise.resolve({ blocks: [{ x: 0, z: 1.8, r: 1.4 }] }) };
  await standForSample(spot);
  assert.notDeepEqual(seen.at(-1), eye);
  world.addresses.isFree = () => false;
  await standForSample({ ...spot, banks: undefined });
  await standForSample({ ...spot, eye: [0, 24, 0] });
  assert.deepEqual(seen.slice(-2), [eye, [0, 24, 0]]);
  assert.deepEqual(seen, prepared);
  await assert.rejects(standForSample(spot), /path.*clear/);
});

test('a sample lets a passer-by get out of frame and reports a lasting obstruction', async t => {
  const before = globalThis.window;
  t.after(() => (globalThis.window = before));
  const person = { ax: 3, az: 4, ground: 1, out: 1 },
    camera = { position: { x: 3, y: 2.7, z: 4 } };
  globalThis.window = { world: { camera, people: { movers: [{ figures: [person] }] } } };
  assert.equal(await clearSample({ within: 0 }), false);
  setTimeout(() => (person.ax += 2), 1);
  assert.equal(await clearSample({ within: 500 }), true);
  person.ax = 3;
  person.ground = 6;
  assert.equal(await clearSample({ within: 0 }), true);
  person.ground = 1;
  person.out = 0;
  assert.equal(await clearSample({ within: 0 }), true);
});

test('a jump near unfinished scenery waits for its meshes and their materials, even without a place name', async () => {
  const built = Promise.withResolvers(),
    linked = Promise.withResolvers(),
    group = {},
    seen = [],
    world = {
      comers: { readyBefore: () => null },
      newcomers: {
        whenLinked(part) {
          seen.push(part);
          return linked.promise;
        },
      },
    },
    arrivals = createWorldArrivals(world, { places: [], isOpening: () => false }),
    near = { x: 8, z: 14 };
  arrivals.waitNear({ x: 5, z: 10, radius: 6, ready: built.promise, group });
  assert.equal(arrivals.readyBefore({ x: 8, z: 15.5 }), null);
  let moved = false;
  const moving = arrivals.readyBefore(near).then(() => (moved = true));
  await new Promise(setImmediate);
  assert.equal(moved, false);
  assert.deepEqual(seen, []);
  built.resolve();
  await new Promise(setImmediate);
  assert.deepEqual(seen, [group]);
  assert.equal(moved, false);
  assert.equal(arrivals.readyBefore({ x: -90, z: 0 }), null);
  linked.resolve();
  await moving;
  assert.equal(arrivals.readyBefore(near), null);
});
