'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { fakeDriver } = require('./fake-driver.cjs');
const { runFlyAt } = require('./fly-at.cjs');

test('each flight begins off its target, looks at it, and is told by where it ended', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  // a tower 20 m thick at the origin that stops nobody; behind its western side a door leads into a hall
  const tower = { shutIn: (x, y, z) => (Math.hypot(x, z) < 10 ? 1 : -Infinity) },
    world = {
      player: {},
      space: { id: 'valley', ground: () => 5 },
      solids: { solids: [tower], distance: (x, y, z) => Math.hypot(x, z) - 10 },
      setFly() {},
      step() {},
      leaveVision: () => (world.space.id = 'valley'),
    };
  let starts = [];
  const onWait = ms => {
    const { player } = world;
    if (ms === 400) starts.push({ ...player });
    if (ms !== 2000) return;
    Object.assign(player, starts.length === 1 ? { x: 2, z: 0 } : { x: 30, z: 0 });
    if (starts.length === 2) world.space.id = 'hall';
  };
  const driver = fakeDriver(world, { onWait }),
    [{ flights, cost }] = await runFlyAt(driver, { places: { 'location/tower': [['tower', 0, 20, 0]] }, sides: 3, away: 50, seconds: 2 });
  for (const { x, y, z, yaw, pitch } of starts) {
    assert.ok(Math.abs(Math.hypot(x, z) - 50) < 1e-9 && y === 32);
    // the way it looks leads to the target
    assert.ok(Math.hypot(x - Math.sin(yaw) * 50, z - Math.cos(yaw) * 50) < 1e-9 && pitch < 0);
  }
  assert.deepEqual(
    flights.map(({ land, near, shut, within }) => ({ land, near, shut, within })),
    [
      { land: 'valley', near: -8, shut: true, within: false },
      { land: 'hall', near: 20, shut: false, within: false },
      { land: 'valley', near: 20, shut: false, within: false },
    ],
  );
  assert.match(said[0], /^tower side 0: at .*, -8 m from a face, SHUT IN$/);
  assert.equal(said[1], 'tower side 1: went in to hall');
  assert.equal(cost.with.length, 2);
  assert.deepEqual(world.solids.solids, [tower], 'the solids are back');
  assert.deepEqual(
    driver.did.filter(([deed]) => deed === 'still'),
    [['still', path.join('out', 'fly-at-tower.jpg')]],
  );
});
