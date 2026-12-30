import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { layBridge } from '../geometry/premises/covered-bridge.js';
import { doorsOut, leadsOn } from '../geometry/premises/doors-out.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createWayOut } from '../rendering/world/way-out.js';

const link = { from: [8, 6], to: [19, 6], y: 4, wide: 3, high: 1.7, dado: 0.8, vault: { every: 1.4 } };
const plan = {
  name: 'Market',
  at: [7, -3],
  turn: 0.7,
  y: -2,
  outline: [
    [0, 0],
    [0, 12],
    [8, 12],
    [8, 0],
  ],
  storeys: ['market', 'gallery'].map(name => ({ height: 4, rooms: { name, doors: [{ at: [8, 6], wide: 1.8 }] } })),
  around: { bridges: [link] },
};

test('a ground door has a path even when the gallery above leads on to a bridge', () => {
  const [door, ...rest] = doorsOut(plan, { houses: [plan] });
  const exit = createWayOut([{ plan, building: readBuilding(plan) }]);
  exit.follow([7 + 7 * Math.cos(plan.turn) + 6 * Math.sin(plan.turn), 2, -3 - 7 * Math.sin(plan.turn) + 6 * Math.cos(plan.turn)]);
  assert.equal(exit.spot().y, -2);
  assert.equal(door.y, -2);
  assert.equal(rest.length, 0);
  const neighbour = { ...plan, at: [7 + 19 * Math.cos(plan.turn), -3 - 19 * Math.sin(plan.turn)], y: -1 };
  assert.ok(leadsOn(neighbour, [-1, 6], [plan], 3));
  assert.ok(!leadsOn(neighbour, [-1, 6], [plan], 0));
});

test('a glazed walk has a ribbed roof with headroom down the middle and solid haunches', () => {
  const { things, solids, build } = layAround(readBuilding(plan), plan.around);
  const [roof] = things;
  assert.equal(roof.thing, 'barrelSkylight');
  assert.deepEqual(roof.places, [[13.5, 6, Math.PI / 2]]);
  assert.equal(roof.y, 5.7);
  assert.equal(roof.long, 11);
  assert.equal(roof.rise, 1.5);
  const faces = new CityFaces(),
    panes = new CityFaces();
  build(faces, panes);
  assert.ok(faces.faces && panes.faces);
  const room = startRoom('around', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS });
  furnishRows(room, things);
  assert.ok(room.B.clear.count > 0);
  assert.equal(room.solid.length, 0, 'its panes are bars of its own: nothing under it bars the way');
  for (let dz = -1.45; dz < 1.5; dz += 0.1) {
    const shell = solids.filter(({ floor, y0, points }) => floor && y0 > 4 && insidePolygon(points, 12, 6 + dz));
    const top = roof.y + Math.sqrt(1.5 ** 2 - dz ** 2);
    assert.ok(shell.some(({ y0, y1 }) => y0 <= top && y1 >= top && y0 > top - 0.25));
  }
});

test('a low vault follows an oblique crossing and leaves the level and open forms alone', () => {
  const {
    things: [roof],
  } = layBridge({ ...link, to: [14, 14], vault: { rise: 0.6 } });
  assert.deepEqual(roof.places, [[11, 10, Math.atan2(0.6, 0.8)]]);
  assert.equal(roof.rise, 0.6);
  for (const open of [false, true]) {
    const { things, solids } = layBridge({ ...link, open, vault: undefined, dado: 0 });
    assert.equal(things.length, 0);
    assert.equal(solids.length, open ? 3 : 4);
  }
  assert.throws(() => layBridge({ ...link, open: true }), RangeError);
});
