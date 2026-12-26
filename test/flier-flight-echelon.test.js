import assert from 'node:assert/strict';
import test from 'node:test';
import { createEchelonPatrol } from '../motion/animals/flier-flight-echelon.js';

test('createEchelonPatrol.prepare stages order, build, and async onBuild once when inside view', async () => {
  let orders = 0,
    builds = 0,
    warmed = false,
    drawn = 0;
  const patrol = createEchelonPatrol({
    center: () => ({ x: 0, z: 0 }),
    view: 500,
    wings: [{ off: [0, 0], r: 100, up: 40, turn: 1, phase: 0 }],
    each: 2,
    order: async () => {
      orders++;
      return { shape: true };
    },
    build: () => {
      builds++;
      return { group: { visible: false }, place() {}, draw: () => drawn++ };
    },
    onBuild: async () => {
      await Promise.resolve();
      warmed = true;
    },
  });
  assert.equal(await patrol.prepare(900, 0), false, 'outside view does not order');
  assert.equal(orders, 0);
  assert.equal(await patrol.prepare(100, 0), true, 'inside view builds and awaits onBuild');
  assert.equal(orders, 1);
  assert.equal(builds, 1);
  assert.equal(warmed, true);
  assert.equal(await patrol.prepare(100, 0), true, 'repeated prepare is idempotent');
  assert.equal(orders, 1);
  assert.equal(builds, 1);
  patrol.update({ position: { x: 100, z: 0 } }, 1);
  assert.equal(drawn, 1, 'update draws prepared company immediately');
});
