import assert from 'node:assert/strict';
import test from 'node:test';
import { doorsFlownAt, heldWalkers } from './world-goings.mjs';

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
