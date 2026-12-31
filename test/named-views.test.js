// The named views of a world and what is told of a thing in it: where the camera stands, who has it, and what a tap meets.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSightRay } from '../rendering/world/world-tells.js';
import { VIEW_DRIFT, createNamedViews } from '../runtime/visitor/named-views.js';

const VIEWS = [
  { name: 'square', eye: [0, 1.7, 30], look: [0, 3, 0], hour: 17, rain: 0 },
  { name: 'roofs', eye: [40, 34, 60], look: [0, 6, 0], fov: 50 },
];

function around({ hash = '', going = null, ...more } = {}) {
  const heard = {},
    told = { hours: [], rains: [], begun: [] },
    host = {
      location: { hash },
      addEventListener: (type, hear) => (heard[type] = hear),
      removeEventListener: type => delete heard[type],
    },
    canvas = { addEventListener: (type, hear) => (heard[type] = hear), removeEventListener: type => delete heard[type] },
    visitor = { going: () => going, end: () => (going = null), begin: fly => ((going = fly ? 'fly' : 'walk'), told.begun.push(going)) },
    camera = new THREE.PerspectiveCamera(60, 16 / 9),
    views = createNamedViews({
      ...{ views: VIEWS, camera, canvas, visitor, host, groundAt: () => 2 },
      ...{ setHour: hour => told.hours.push(hour), setRain: rain => told.rains.push(rain) },
      ...more,
    });
  return { views, camera, told, heard, host, visitor };
}
const key = code => ({ code });

test('a world opens at the first view, or at the one named behind its address', () => {
  const { views, camera, told } = around();
  views.open();
  assert.equal(views.now(), null, 'the visitor has the camera at once');
  assert.deepEqual(told.begun, ['fly']);
  assert.deepEqual(
    [camera.position.x, +camera.position.y.toFixed(6), camera.position.z],
    [0, 3.8, 30],
    "a hand over where a walker's eyes would be",
  );
  assert.deepEqual([told.hours, told.rains], [[17], [0, null]], 'its hour stays, and the weather goes on');
  assert.deepEqual(views.standAt(VIEWS[1]), { eye: [40, 36, 60], look: [0, 8, 0] }, 'where a visitor who travels there stands');
  const other = around({ hash: '#view=roofs' });
  other.views.open();
  assert.equal(other.views.now().name, 'roofs');
  other.host.location.hash = '#view=square';
  other.heard.hashchange();
  assert.equal(other.views.now().name, 'square');
  const lost = around({ hash: '#view=nowhere' });
  lost.views.open();
  assert.deepEqual([lost.views.now(), lost.camera.position.z], [null, 30]);
  const afoot = around({ views: [{ ...VIEWS[0], fly: false }] });
  afoot.views.open();
  assert.deepEqual([afoot.told.begun, afoot.camera.position.y], [['walk'], 3.7]);
});

test('a view with a level of its own stands over that, whatever pit the land has there', () => {
  const { views, camera } = around({ views: [{ name: 'cellar', eye: [0, -1.3, 4], look: [0, -1.3, 0], level: 5 }], groundAt: () => -40 });
  views.go(0);
  assert.deepEqual(camera.position.toArray(), [0, 3.7, 4]);
});

test('a view of the sea is measured from the water, never from its bed', () => {
  const sea = [{ name: 'horn', eye: [0, 16, 9], look: [0, 42, 0] }],
    { views, camera } = around({ views: sea, groundAt: (x, z) => (z > 5 ? -20 : 33), waterLevel: 0 });
  views.go(0);
  assert.deepEqual(camera.position.toArray(), [0, 16, 9]);
  assert.deepEqual(views.standAt(sea[0]).look, [0, 75, 0], 'land over the water counts as ever');
});

test('the camera drifts slowly and not far until the visitor takes it', () => {
  const { views, camera, told, heard } = around(),
    stood = new THREE.Vector3();
  views.go(0);
  stood.copy(camera.position);
  let farthest = 0,
    fastest = 0;
  for (let i = 0; i < 60 * 90; i++) {
    const before = camera.position.clone();
    assert.equal(views.update(1 / 60), true);
    fastest = Math.max(fastest, camera.position.distanceTo(before) * 60);
    farthest = Math.max(farthest, camera.position.distanceTo(stood));
  }
  assert.ok(farthest > 0.5 && farthest < 30 * VIEW_DRIFT.share * 1.3, `${farthest} m`);
  assert.ok(fastest < 0.35, `${fastest} m a second`);
  heard.pointerdown();
  assert.deepEqual(told.begun, ['walk']);
  assert.equal(told.rains.at(-1), null, 'the weather goes on as it comes');
  const heardOf = told.rains.length;
  views.go(1); // which tells of no rain
  views.leave();
  assert.equal(told.rains.length, heardOf, 'the rain a visitor let fall is theirs');
  assert.equal(views.update(1 / 60), false);
  assert.equal(camera.fov, 60);
});

test('in a corridor the camera does not drift through its walls', () => {
  // walls 1 m to either side of the eye
  const solids = { distance: x => 1 - Math.abs(x) },
    { views, camera } = around({ views: [{ name: 'corridor', eye: [0, 1.7, 0], look: [0, 1.7, -60] }], solids });
  views.go(0);
  let far = 0;
  for (let i = 0; i < 200; i++) {
    views.update(0.5);
    far = Math.max(far, Math.abs(camera.position.x));
  }
  assert.ok(far > 0.4 && far <= 0.6, `it swings ${far} m`);
});

test('number keys lead to the views, and a key that walks takes the camera', () => {
  const { views, camera, told } = around();
  views.go(0);
  assert.equal(views.press(key('Digit2')), true);
  assert.equal(views.now().name, 'roofs');
  assert.equal(camera.fov, 50);
  assert.equal(views.press(key('Digit7')), false, 'there are two');
  assert.equal(views.press({ code: 'Digit1', target: { closest: () => ({}) } }), false, 'a number is written into a field');
  assert.equal(views.press(key('KeyW')), false, 'and goes on to the visitor');
  assert.deepEqual(told.begun, ['fly'], 'from so high one flies');
  assert.equal(views.now(), null);
  assert.equal(views.press(key('Digit1')), true, 'and back, from wherever one is');
  assert.equal(views.press(key('KeyF')), true);
  assert.deepEqual(told.begun, ['fly', 'walk', 'fly'], 'the key to fly lifts them off the ground');
});

test('who is set down elsewhere by a map has the camera', () => {
  const { views, visitor } = around();
  views.go(0);
  visitor.begin(true);
  assert.equal(views.update(1 / 60), false);
  assert.equal(views.now(), null);
});

test('a phone held upright still sees the subject from side to side', () => {
  const { views, camera } = around();
  camera.aspect = 430 / 932;
  views.go(0);
  const across = (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 180) / Math.PI;
  assert.ok(across > 40 && camera.fov <= 78.001, `${across} of ${camera.fov}`);
});

test('a wrong view is told in one line', () => {
  const wrong = (views, message) => assert.throws(() => around({ views }), message);
  wrong([], /createNamedViews: views has no view/);
  wrong([{ name: 'a', eye: [0, 1], look: [0, 0, 0] }], /views\[0\] \("a"\): eye is \[x, up, z\] in metres \(it is \[0,1\]\)/);
  wrong([{ name: 'a', eye: [0, 1, 0], loko: [0, 0, 0] }], /there is no field "loko" \(did you mean "look"\?\)/);
});

test('a ray of sight ends at the first wall or at the ground', () => {
  const ball = { distance: (x, y, z) => Math.hypot(x, y - 5, z + 40) - 5 },
    firstOf = createSightRay({ groundAt: () => 0, solids: ball, far: 200 }),
    from = new THREE.Vector3(0, 5, 0),
    met = new THREE.Vector3(),
    towards = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  assert.equal(firstOf(from, towards(0, 0, -1), met), 'solid');
  assert.ok(Math.abs(met.z + 35) < 0.3, String(met.z));
  assert.equal(firstOf(from, towards(0, -1, 1), met), 'ground');
  assert.ok(Math.abs(met.z - 5) < 0.3, String(met.z));
  assert.equal(firstOf(from, towards(0, 1, 1), met), null);
});

test('a view that begins hands the camera to the visitor at once, on the wing if it says so', () => {
  const low = { name: 'low', eye: [3, 1.7, 9], look: [0, 2, 0], fly: true, begins: true },
    { views, camera, told } = around({ views: [low, ...VIEWS] });
  views.open();
  assert.equal(views.now(), null);
  assert.deepEqual(told.begun, ['fly']);
  assert.deepEqual(camera.position.toArray(), [3, 3.7, 9]);
  assert.ok(views.go('square') && views.now().name === 'square');
});
