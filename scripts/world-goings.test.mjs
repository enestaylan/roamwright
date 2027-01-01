import assert from 'node:assert/strict';
import test from 'node:test';
import { heldWalkers } from './world-goings.mjs';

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
