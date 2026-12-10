import assert from 'node:assert/strict';
import test from 'node:test';
import { createCastManager } from '../motion/cast-manager.js';

test('unvisited actors enlist once, at their own home or on direct lookup, with the original pose index', () => {
  let hall = false;
  const cast = createCastManager({
    camera: { position: { x: 0, y: 0, z: 0 } },
    getElapsed: () => 0,
    isSpaceBuilt: id => id === 'world' || hall,
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    motion: { setAfoot() {}, takePose() {} },
  });
  const home = { in: 'hall', d: [2, 3] };
  cast.buildActors(
    { narrator: { look: {} }, guest: { look: {}, home }, host: { look: {}, home }, bird: { look: {} } },
    { defer: id => id !== 'narrator' },
  );
  assert.deepEqual(Object.keys(cast.actors), ['narrator']);
  assert.equal(cast.enlistedActor('guest'), null);
  assert.equal(cast.actorList.length, 1);
  const guest = cast.actors.guest;
  assert.equal(guest.active, false);
  assert.equal(cast.enlistedActor('guest'), guest);
  assert.equal(cast.actors.bird.castIndex, 3);
  hall = true;
  cast.onSpaceBuilt('hall');
  assert.equal(cast.actorList.length, 4);
  assert.equal(cast.actors.guest, guest);
  assert.equal(guest.active, true);
  assert.deepEqual([cast.actors.host.castIndex, cast.actors.host.x, cast.actors.host.z], [2, 2, 3]);
  hall = false;
  cast.onSpaceReleased('hall');
  assert.equal(guest.active, false);
  hall = true;
  cast.onSpaceBuilt('hall');
  assert.equal(cast.actorList.length, 4);
  assert.equal(guest.active, true);
});
