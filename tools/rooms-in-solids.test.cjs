'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fakeDriver } = require('./fake-driver.cjs');
const { listRoomsInSolids, roomsInSolids } = require('./rooms-in-solids.cjs');

// A scene of a hall 38 m wide and 20 m high, open below, and a low wall beside it.
async function scene() {
  const THREE = await import('three'),
    group = new THREE.Group(),
    box = (name, wide, high, x) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, wide), new THREE.MeshBasicMaterial());
      mesh.name = name;
      mesh.position.set(x, high / 2, 0);
      group.add(mesh);
      return mesh;
    };
  return { group, hall: box('hall', 38, 20, 0), wall: box('wall', 30, 3, 80) };
}
const space = { id: 'valley', ground: () => 0 };

test('a hall that can be flown into is found with its size, a low wall is not, and the keep-out holds what it holds', async () => {
  const { group, hall } = await scene(),
    { land, looked, list } = roomsInSolids({ scene: group, space });
  assert.deepEqual([land, looked, list.length], ['valley', 1, 1]);
  const [{ name, ground, high, where, kept }] = list;
  assert.deepEqual([name, ground, high, where[1], kept], ['hall', 9 * 9 * 16, 20, 10, false]); // nine lines each way, four metres apart
  assert.ok(Math.hypot(where[0], where[2]) < 27);
  assert.equal(roomsInSolids({ scene: group, space, solids: { solids: [], distance: () => 1 } }).list[0].kept, true);
  // what is left out, what stands in an unseen part of the land, and what is asked to be higher
  assert.equal(roomsInSolids({ scene: group, space }, { without: [hall] }).list.length, 0);
  assert.equal(roomsInSolids({ scene: group, space }, { high: 25 }).list.length, 0);
  group.visible = false;
  assert.equal(roomsInSolids({ scene: group, space }).looked, 0);
});

test('a page is asked with what the world leaves out, by where it holds it', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  const { group, hall } = await scene(),
    driver = fakeDriver({ scene: group, space }, { globals: { MINE: { moon: { group: hall } } } });
  await listRoomsInSolids(driver, { addresses: ['location/mill'] });
  assert.match(said[1], /^ {2}hall \| \d+ m2, 20 m high \| at .* \| OPEN$/);
  const [land] = await listRoomsInSolids(driver, { addresses: ['location/mill'], without: ['MINE.moon.group', 'MINE.sun'] });
  assert.equal(land.list.length, 0);
});
