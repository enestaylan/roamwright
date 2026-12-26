import assert from 'node:assert/strict';
import test from 'node:test';
import { SET_DOWN_DEFAULTS, clearEyeFromObstacles, placeSetDown } from '../runtime/visitor/place-set-down.js';
import { MARKER_ARRIVAL_DEFAULTS, arriveFacingMarker, isMarkerFramed, projectCameraNdc } from '../runtime/visitor/marker-framing.js';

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

test('projectCameraNdc centres points directly ahead and rejects points behind the camera', () => {
  const ahead = projectCameraNdc({ x: 0, y: 4, z: 20 }, 0, 0, { x: 0, y: 4, z: 0 });
  near(ahead.depth, 20);
  near(ahead.ndcX, 0);
  near(ahead.ndcY, 0);
  const behind = projectCameraNdc({ x: 0, y: 4, z: 20 }, 0, 0, { x: 0, y: 4, z: 30 });
  assert.ok(behind.depth < 0);
  assert.equal(behind.ndcX, Infinity);
});

test('arriveFacingMarker keeps an arrival that already frames the marker cleanly', () => {
  const flat = () => 0;
  const marker = { x: 0, y: 0, z: 0 };
  const current = { x: 0, y: 4, z: 20, yaw: 0, pitch: Math.atan2(1.4 - 4, 20) };
  const res = arriveFacingMarker({ marker, current, flying: true, ground: flat });
  assert.equal(res.changed, false);
  near(res.x, 0);
  near(res.y, 4);
  near(res.z, 20);
  near(res.yaw, 0);
});

test('arriveFacingMarker steps back and lowers a close high arrival so the ring sits in the middle third', () => {
  const flat = () => 0;
  const marker = { x: 1, y: 0, z: 3 };
  const current = { x: 0, y: 10.72, z: 8, yaw: 0, pitch: -0.02 };
  const res = arriveFacingMarker({ marker, current, flying: true, ground: flat });
  assert.equal(res.changed, true);
  assert.ok(res.dist >= 15 && res.dist <= 30, `expected 15..30 m, got ${res.dist}`);
  assert.ok(res.y <= 5, `expected low flight height, got ${res.y}`);
  const check = isMarkerFramed({ eye: res, yaw: res.yaw, pitch: res.pitch, marker, ground: flat });
  assert.equal(check.ok, true);
  assert.ok(Math.abs(check.ring.ndcX) <= 1 / 3 && Math.abs(check.ring.ndcY) <= 1 / 3);
});

test('arriveFacingMarker preserves facing when standing on top of the marker', () => {
  const flat = () => 0;
  const marker = { x: 10, y: 0, z: 20 };
  const current = { x: 10, y: 10.72, z: 20.5, yaw: Math.PI / 2, pitch: 0 };
  const res = arriveFacingMarker({ marker, current, flying: true, ground: flat });
  assert.equal(res.changed, true);
  // Stepping back along yaw = +PI/2 moves +x (east), so camera still faces west (yaw = +PI/2).
  assert.ok(res.x > marker.x + 12);
  near(res.yaw, Math.PI / 2);
});

test('arriveFacingMarker rotates around a solid pillar or hill blocking the sightline', () => {
  const marker = { x: 0, y: 0, z: 0 };
  const current = { x: 0, y: 10.72, z: 4, yaw: 0, pitch: 0 };
  // A hill and a pillar directly south (+z) of the marker
  const ground = (x, z) => (Math.abs(x) < 4 && z > 4 && z < 16 ? 8 : 0);
  const blocked = (x, z, r) => Math.hypot(x - 0, z - 10) < 2.5 + r;
  const res = arriveFacingMarker({ marker, current, flying: true, ground, blocked });
  assert.equal(res.changed, true);
  assert.equal(res.solidClear, true);
  const check = isMarkerFramed({ eye: res, yaw: res.yaw, pitch: res.pitch, marker, ground, blocked });
  assert.equal(check.ok, true);
  assert.equal(check.groundClear, true);
  assert.equal(check.solidClear, true);
});

test('arriveFacingMarker falls back to low flight when walking has no dry spot in range', () => {
  const marker = { x: 0, y: 3, z: 0 };
  const current = { x: 0, y: 4.72, z: 2, yaw: 0, pitch: 0 };
  // Small dry deck surrounded by sea
  const ground = (x, z) => (Math.hypot(x, z) <= 5 ? 3 : -4);
  const res = arriveFacingMarker({
    marker,
    current,
    flying: false,
    allowFlyFallback: true,
    ground,
    waterLevel: 0.5,
  });
  assert.equal(res.changed, true);
  assert.equal(res.flying, true);
  assert.ok(res.y >= 0.5 + MARKER_ARRIVAL_DEFAULTS.eye);
  const check = isMarkerFramed({
    eye: res,
    yaw: res.yaw,
    pitch: res.pitch,
    marker,
    ground,
    floor: (x, z) => Math.max(ground(x, z), 0.5),
  });
  assert.equal(check.ok, true);
});

test('arriveFacingMarker keeps eye above walkable decks even when flight floor is lower, and serves beyond-border markers', () => {
  const deckGround = () => 70;
  const lowSeaFloor = () => 0;
  const marker = { x: 500, y: 70, z: 0 };
  const current = { x: 505, y: 80.7, z: 6, yaw: 0, pitch: -0.02 };
  const res = arriveFacingMarker({
    marker,
    current,
    flying: true,
    ground: deckGround,
    floor: lowSeaFloor,
    inBounds: (x, z) => Math.abs(x) <= 200 && Math.abs(z) <= 200,
  });
  assert.equal(res.changed, true);
  assert.ok(res.y >= 70 + MARKER_ARRIVAL_DEFAULTS.eye, `expected eye above 70 m deck, got ${res.y}`);
  const check = isMarkerFramed({
    eye: res,
    yaw: res.yaw,
    pitch: res.pitch,
    marker,
    ground: deckGround,
    floor: (x, z) => Math.max(deckGround(x, z), lowSeaFloor(x, z)),
  });
  assert.equal(check.ok, true);
});

test('arriveFacingMarker moves out of a tree crown at eye height', () => {
  const flat = () => 0;
  const marker = { x: 0, y: 0, z: 0 };
  const current = { x: 0, y: 1.72, z: 20, yaw: 0, pitch: 0 };
  const inCrown = (x, y, z) => Math.hypot(x - 0, z - 20) < 5 && y < 12;
  const res = arriveFacingMarker({ marker, current, flying: false, ground: flat, blockedEye: inCrown });
  assert.equal(res.changed, true);
  assert.equal(inCrown(res.x, res.y, res.z), false);
});

test('clearEyeFromObstacles steps clear of a crown and lifts only when walled in', () => {
  const flat = () => 0;
  const crown = (x, y, z) => Math.hypot(x, z) < 4 && y < 10;
  const stepped = clearEyeFromObstacles({
    pose: { x: 0, y: 1.72, z: 0, yaw: 0, pitch: 0 },
    ground: flat,
    blockedEye: crown,
    allowLift: true,
  });
  assert.equal(stepped.changed, true);
  assert.equal(stepped.flying, false);
  assert.equal(crown(stepped.x, stepped.y, stepped.z), false);

  const canopy = (_x, y, _z) => y < 9;
  const lifted = clearEyeFromObstacles({
    pose: { x: 0, y: 1.72, z: 0, yaw: 0, pitch: 0 },
    ground: flat,
    blockedEye: canopy,
    allowLift: true,
    maxStep: 6,
  });
  assert.equal(lifted.changed, true);
  assert.equal(lifted.flying, true);
  assert.ok(lifted.y >= 9);
});

test('arriveFacingMarker rises to a marker on a tower, and stands a flyer before one in a cleft', () => {
  const framed = (res, marker, ground, floor) =>
    isMarkerFramed({ eye: res, yaw: res.yaw, pitch: res.pitch, marker, ground, floor: res.flying ? floor : ground });
  const tower = (x, z) => (Math.hypot(x, z) < 6 ? 30 : 0),
    roof = { x: 0, y: 30, z: 0 };
  const high = arriveFacingMarker({ marker: roof, current: { x: 5, y: 11, z: 6, yaw: 0, pitch: 0 }, ground: tower });
  assert.equal(high.flying, true);
  assert.ok(high.y > 30);
  assert.equal(framed(high, roof, tower, tower).ok, true);
  const flat = () => 0,
    rim = () => 40,
    floor = { x: 0, y: 0, z: 0 };
  const low = arriveFacingMarker({ marker: floor, current: { x: 5, y: 50, z: 6, yaw: 0, pitch: 0 }, ground: flat, floor: rim });
  assert.equal(low.flying, false);
  near(low.y, MARKER_ARRIVAL_DEFAULTS.eye);
  assert.equal(framed(low, floor, flat, rim).ok, true);
});
