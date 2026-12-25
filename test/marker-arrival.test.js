import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMarkerArrival, sceneMarkersIn, underRoof } from '../motion/visitor/marker-arrival.js';
import { isMarkerFramed } from '../runtime/visitor/place-set-down.js';

const ground = () => 1;
const glade = over => ({ id: 'glade', flyable: true, bound: 200, ground, spawn: { x: 0, z: 60, yaw: 3 }, ...over });
const arrivals = markers => createMarkerArrival({ markersOf: () => markers, eye: 1.7, arrivalHeight: 6, collide: () => null });

test('markers stand where their scene says, or beside the anchor its space sets out', () => {
  const spaces = { glade: glade({ origin: { x: 100, z: 50 } }) },
    scenes = [
      { id: 'a', space: 'glade', pos: { x: 3, z: 4 } },
      { id: 'b', space: 'glade', marker: [1, 2] },
      { id: 'c', space: 'elsewhere', pos: { x: 0, z: 0 } },
      { id: 'd', pos: { x: 0, z: 0 } },
    ];
  assert.deepEqual(
    sceneMarkersIn(spaces.glade, scenes, { spaces, where: () => undefined }).map(({ ev, x, y, z }) => [ev.id, x, y, z]),
    [
      ['a', 3, 1, 4],
      ['b', 101, 1, 52],
    ],
  );
});

test('a way in is turned to the nearest marker, in front of the visitor and inside the space', () => {
  const space = glade(),
    marker = { x: 0, y: 1, z: 0 },
    view = arrivals([marker, { x: 90, y: 1, z: 90 }]).intoSpace(space);
  assert.equal(view.changed, true);
  assert.equal(view.marker.x, 0);
  assert.ok(isMarkerFramed({ eye: view, yaw: view.yaw, pitch: view.pitch, marker, ground, floor: ground, tuning: { eye: 1.7 } }));
  assert.equal(arrivals([]).intoSpace(space), null);
  assert.equal(arrivals([marker]).intoSpace(glade({ flyable: false })), null);
});

test('a place claims a marker near it, else one near where its visitors are set down', () => {
  const place = { x: 0, z: 0 },
    stand = { x: 60, z: 0, yaw: 0 },
    at = marker => arrivals([{ y: 1, z: 0, ...marker }]).atPlace(glade(), place, stand);
  assert.equal(at({ x: 30 }).marker.x, 30);
  assert.equal(at({ x: 72 }).marker.x, 72);
  assert.equal(at({ x: 90 }), null);
});

test('a place keeps to the markers on its own level, and a flyer alone takes one far over it', () => {
  const tower = (x, z) => (Math.hypot(x - 20, z) < 5 ? 41 : 1),
    space = glade({ ground: tower }),
    roof = { x: 20, y: 41, z: 0 },
    street = { x: 0, y: 1, z: 30 },
    at = (markers, how) => arrivals(markers).atPlace(space, { x: 0, z: 0 }, { x: 0, z: 3, yaw: 0 }, how);
  assert.equal(at([roof, street], { flying: true }).marker.y, 1);
  assert.equal(at([roof], { flying: false, allowFlyFallback: true }), null);
  assert.equal(at([roof], { flying: true }).marker.y, 41);
  assert.equal(at([roof, street], { flying: false, height: 40 }).marker.y, 41);
});

test('a marker under a roof that no flyer comes beneath is met on foot', () => {
  const space = glade({ roofHeight: () => 6, flight: { ground: () => 20 } }),
    marker = { x: 0, y: 1, z: 0 },
    from = { x: 5, y: 28, z: 6, yaw: 0, pitch: 0 },
    view = arrivals([marker]).facing(space, marker, from);
  assert.equal(view.flying, false);
  assert.equal(view.y, 2.7);
  assert.equal(arrivals([marker]).facing(glade({ roofHeight: () => 60, flight: { ground: () => 2 } }), marker, from).flying, true);
});

test('a roof bars a flyer only where the floor of flight lies over it', () => {
  const cave = glade({ roofHeight: (x, z) => (z < 0 ? 6 : null), flight: { ground: () => 20 } });
  assert.equal(underRoof(cave, { x: 0, z: -5 }), true);
  assert.equal(underRoof(cave, { x: 0, z: 5 }), false);
  assert.equal(underRoof(glade({ roofHeight: () => 6 }), { x: 0, z: 0 }), false);
});
