import assert from 'node:assert/strict';
import test from 'node:test';
import { placeSetDown, SET_DOWN_DEFAULTS } from '../runtime/place-set-down.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const from = { x: 0, z: 40, yaw: 0.3 };

test('a place with its own standing spot sets the visitor down there, facing it', () => {
  const at = placeSetDown({ place: { x: 0, z: 0 }, arrive: { x: 0, z: 16 }, from, height: 4 });
  assert.deepEqual([at.x, at.z], [0, 16]);
  near(at.yaw, 0); // facing -z, toward the place
  near(at.pitch, Math.atan2(2 - SET_DOWN_DEFAULTS.eye, 16));
});

test('without one, the visitor stands short of the place on the way from the way in, farther for a taller place', () => {
  const room = placeSetDown({ place: { x: 0, z: 0 }, from, height: 2 }),
    tower = placeSetDown({ place: { x: 0, z: 0 }, from, height: 20 }),
    yard = placeSetDown({ place: { x: 0, z: 0 }, from, height: 5 });
  near(room.z, SET_DOWN_DEFAULTS.standInside);
  near(tower.z, 20 * SET_DOWN_DEFAULTS.standPerHeight);
  near(yard.z, SET_DOWN_DEFAULTS.stand);
  near(tower.pitch, Math.atan2(10 - SET_DOWN_DEFAULTS.eye, 22)); // eyes raised to the middle of the place
  assert.equal(placeSetDown({ place: { x: 0, z: 0 }, from: { x: 0, z: 1, yaw: 0 }, height: 20 }).z, 1); // never past the way in
});

test('a district is stood in, keeping the way-in facing and resting pitch', () => {
  const at = placeSetDown({ place: { x: 3, z: 4 }, from, height: 6, stoodIn: true });
  assert.deepEqual(at, { x: 3, z: 4, yaw: 0.3, pitch: undefined, walk: false });
});

test('in flight the visitor looks down at a tall place', () => {
  const at = placeSetDown({ place: { x: 0, z: 0 }, arrive: { x: 0, z: 30 }, from, height: 12, flying: true });
  near(at.pitch, -Math.atan2(SET_DOWN_DEFAULTS.flightDrop, 30));
  assert.equal(at.walk, false);
});

test('a place no higher than a storey is met on foot, even by a visitor who flew in', () => {
  const room = placeSetDown({ place: { x: 0, z: 0 }, arrive: { x: 0, z: 16 }, from, height: SET_DOWN_DEFAULTS.roomHeight, flying: true }),
    onIt = placeSetDown({ place: { x: 0, z: 0 }, arrive: { x: 0.2, z: 0 }, from, height: 1, flying: true });
  assert.equal(room.walk, true);
  near(room.pitch, Math.atan2(SET_DOWN_DEFAULTS.roomHeight / 2 - SET_DOWN_DEFAULTS.eye, 16)); // level eyes, not looking down
  assert.deepEqual([onIt.walk, onIt.pitch], [true, undefined]);
});

test('a spot in a wall is cleared before the facing is taken, and tuning replaces the defaults', () => {
  const at = placeSetDown({ place: { x: 0, z: 0 }, from, height: 2, clear: () => ({ x: 2, z: 2 }), tuning: { lookUp: 0 } });
  assert.deepEqual([at.x, at.z, at.pitch], [2, 2, 0]);
  near(at.yaw, Math.atan2(2, 2));
});

test('the eyes are raised no further than the look-up limit', () => {
  const at = placeSetDown({ place: { x: 0, z: 0 }, arrive: { x: 0, z: 4 }, from, height: 30 });
  near(at.pitch, SET_DOWN_DEFAULTS.lookUp);
});
