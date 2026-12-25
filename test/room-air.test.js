import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { measureRoomAir } from '../motion/rooms/room-air.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createSpaces, isFlyableSpace, spaceFlightExtent } from '../motion/solids/spaces.js';

// A room of 8 x 8 x 4 m: walls, floor and ceiling; a table in the east; a doorway in the south wall under its lintel, from
// `west` to `east` of the middle.
function room(west = -0.7, east = 0.7) {
  const g = new THREE.Group(),
    box = (x0, y0, z0, x1, y1, z1, extra) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial(extra));
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      g.add(mesh);
    };
  box(-4, -0.1, -4, 4, 0, 6);
  box(-4, 4, -4, 4, 4.1, 6);
  box(-4.1, 0, -4, -4, 4, 6);
  box(4, 0, -4, 4.1, 4, 6);
  box(-4, 0, -4.1, 4, 4, -4);
  box(-4, 0, 4, west, 4, 4.1);
  box(east, 0, 4, 4, 4, 4.1);
  box(west, 2.2, 4, east, 4, 4.1);
  box(1.5, 0, -1, 3, 0.8, 1);
  box(-3, 0, -3, -2, 4, -2, { blending: THREE.AdditiveBlending, transparent: true }); // a shaft of light
  return g;
}
const extent = { cx: 0, cz: 1, bx: 4, bz: 5 },
  flown = (air, from, to) => {
    const at = { x: to[0], y: to[1], z: to[2] };
    air.fly({ x: from[0], y: from[1], z: from[2] }, at);
    return at;
  };

test('a flyer passes over a table and through light, and is stopped by walls, ceiling and a lintel', () => {
  const air = measureRoomAir(room(), extent);
  assert.ok(flown(air, [0, 1.7, 0], [3.5, 1.7, 0]).x > 3.4, 'over the table');
  assert.ok(flown(air, [0, 1, 0], [3.5, 1, 0]).x < 1.4, 'not through it');
  assert.ok(flown(air, [0, 1.7, -2.5], [-3.5, 1.7, -2.5]).x < -3.4, 'through the light');
  assert.ok(flown(air, [0, 1.7, 0], [-9, 1.7, 0]).x > -4, 'not through the wall');
  assert.ok(flown(air, [0, 1.7, 0], [0, 9, 0]).y < 4, 'not through the ceiling');
  assert.ok(flown(air, [0, 1.6, 2], [0, 1.6, 5]).z > 4.9, 'out under the lintel');
  assert.ok(flown(air, [0, 3, 2], [0, 3, 5]).z < 4, 'not through the lintel');
  const along = flown(air, [-3.5, 1.7, 0], [-5, 1.7, 2]);
  assert.ok(along.z > 1.9 && along.x > -4, 'along the wall');
});

test('a doorway of 0.9 m lets a flyer through, wherever it stands among the cells', () => {
  for (let shift = 0; shift < 0.14; shift += 0.02) {
    const air = measureRoomAir(room(shift - 0.45, shift + 0.45), extent);
    assert.ok(flown(air, [shift, 1.7, 2], [shift, 1.7, 5]).z > 4.9, `a door ${shift} m aside`);
  }
});

test('what is measured begins at the floor one walks on, however deep the rock goes beneath it', () => {
  const g = room(),
    rock = new THREE.Mesh(new THREE.BoxGeometry(8, 90, 10), new THREE.MeshBasicMaterial());
  rock.position.set(0, -45.2, 1);
  g.add(rock);
  assert.equal(measureRoomAir(g, extent, { ground: () => 0 }).filled(0, 1.7, 0), false);
});

test('a shape the card alone holds is passed over', () => {
  const g = room();
  const given = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  given.geometry.index.array = null;
  g.add(given);
  assert.doesNotThrow(() => measureRoomAir(g, extent));
});

test('a room is flown in at a walker’s pace and not left', () => {
  const spatial = createSpaces({ id: 'land', flyable: true }),
    sp = spatial.addSpace({
      id: 'room',
      origin: { x: 0, z: 0 },
      ...extent,
      ground: () => 0,
      ceiling: () => 4,
      flightRoom: 0.35,
      flyInside: true,
      air: measureRoomAir(room(), extent),
    });
  assert.equal(isFlyableSpace(sp, { x: 0, y: 1.7, z: 0 }), true);
  assert.equal(isFlyableSpace({ ...sp, crawl: {} }), false);
  assert.equal(spaceFlightExtent(sp, 30).bx, 4);
  spatial.useSpace(sp);
  const { player, input, liftOff, update } = createPlayer(spatial, { fly: 46, flyFast: 150, liftSpeed: 26 });
  Object.assign(player, { x: 0, y: 1.7, z: 0, yaw: -Math.PI / 2, pitch: 0 });
  input.fly = true;
  liftOff();
  input.forward = 1;
  for (let i = 0; i < 60; i++) update(1 / 60);
  assert.ok(player.x > 1.5 && player.x < 3.6, `x ${player.x}`);
  assert.ok(player.y > 1.7 && player.y < 3.7, `y ${player.y}`);
  for (let i = 0; i < 600; i++) update(1 / 60);
  assert.ok(player.x < 4 && Math.abs(player.vx) < 1, 'held by the wall');
});
