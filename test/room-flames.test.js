// A flame close to a wall lights the room from before it, so that the wall behind it is not burnt out to white.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoomKit } from '../geometry/rooms/room-kit.js';
import { createFlameSources } from '../rendering/light/flame-sources.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('a sconce throws its light from so far before its flame, the way it faces', () => {
  const sites = [],
    { startRoom, lamp } = createRoomKit({ addSite: site => sites.push(site) }),
    room = startRoom('passage', { x: 100, z: 0 });
  lamp(room, 'wallSconce', { x: 1, y: 1.6, yaw: Math.PI / 2, light: 0.2, out: 0.4 });
  lamp(room, 'wallSconce', { x: 1, y: 1.6, yaw: Math.PI / 2, light: 0.2 });
  const [stood, plain] = sites.map(site => createFlameSources().sourceOf(site, 'lantern', 0));
  assert.ok(near(stood.x - plain.x, 0.4) && near(stood.z, plain.z));
  assert.equal(stood.phase, plain.phase, 'it flickers as it did');
});

test("a hearth's light stands before its mouth, its flames on the logs", () => {
  const sites = [],
    { startRoom, wallRun, hearth } = createRoomKit({ addSite: site => sites.push(site) }),
    room = startRoom('hall', { x: 0, z: 0 });
  hearth(room, wallRun(room, [-3, -3], [3, -3], 3, []), 3, 3, { deep: 0.6 });
  const [site] = sites;
  assert.ok(near(site.z, -2.7), 'the flames burn 0.3 m from the wall');
  assert.ok(near(createFlameSources().sourceOf(site, 'fire', 0).z, -2.2), 'the light stands 0.2 m before the breast');
});
