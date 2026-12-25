// The parts of a frame a page takes from the engine: what is drawn behind an arrival's curtain, the light in the water, the sun in the
// picture, and a light that is no number.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLightWatch } from '../rendering/light/light-watch.js';
import { createStandingSolids, markSolid } from '../rendering/towns/standing-solids.js';
import { createSunInPicture } from '../rendering/sky/sun-in-picture.js';
import { lightInWater } from '../rendering/water/water-light.js';
import { createKeepOut } from '../motion/solids/keep-out.js';
import { ARRIVAL_AWAY, defersFarShadow, defersSky, drawnInArrival, fitsQuarters, movesPeople } from '../runtime/loading/arrival-frames.js';
import { stepUntil } from '../runtime/frames/perf-probe.js';
import { personLine } from '../runtime/pages/person-line.js';
import { placeSpot } from '../runtime/visitor/place-spot.js';
import { standsAt } from '../runtime/films/story-time.js';

test('each heavy pass of an arrival has a hidden frame of its own', () => {
  const drawn = [0, 1, 2, 3, 4, 5].map(frame => drawnInArrival(frame));
  assert.deepEqual(drawn, ['nothing', 'farShadow', 'nothing', 'nothing', 'nearShadow', 'picture']);
  assert.equal(drawnInArrival(5, { isWarming: true }), 'nothing');
  assert.equal(drawnInArrival(-1, { isWarming: true }), 'picture'); // no arrival: always drawn
  assert.equal(drawnInArrival(ARRIVAL_AWAY), 'nothing');
  assert.equal(drawnInArrival(ARRIVAL_AWAY, { isHandingOver: true }), 'picture');
  assert.deepEqual([-1, 0, 1, 2, 5].map(movesPeople), [true, false, false, true, true]);
  assert.deepEqual([-1, 2, 4, 5].map(fitsQuarters), [true, false, false, true]);
  assert.deepEqual([-1, 0, 1].map(defersFarShadow), [false, true, false]);
  assert.deepEqual([-1, 1, 2].map(defersSky), [false, true, false]);
});

test('water at night takes the light of the moon, and never less than its own share', () => {
  assert.equal(lightInWater(1, 0.9), 1);
  assert.equal(lightInWater(0, 0.02), 0.12);
  assert.equal(lightInWater(0, 0.3), 0.3);
});

test('the sun dazzles who looks into it, and nobody in a closed room or with it at their back', () => {
  const camera = new THREE.PerspectiveCamera(60, 2),
    value = given => ({ value: given }),
    uniforms = { uSun: value(new THREE.Vector2()), uTan: value(new THREE.Vector2()), uAspect: value(0), uRay: value(0) },
    env = {
      sunDir: new THREE.Vector3(0, 0.2, -1).normalize(),
      sunCol: new THREE.Color(1, 0.8, 0.6),
      dusk: 0,
      low: 0,
      wet: 0,
      dust: 0,
      dazzle: 0,
    };
  let dazzle = 0;
  const post = { final: { uniforms: { ...uniforms, uRayCol: value(new THREE.Color()) } }, bloom: { setDazzle: given => (dazzle = given) } },
    aim = createSunInPicture(camera);
  camera.updateMatrixWorld();
  aim(post, env);
  assert.ok(uniforms.uRay.value > 0.4 && dazzle > 0.1);
  assert.ok(uniforms.uSun.value.y > 0.6);
  aim(post, env, false);
  assert.deepEqual([uniforms.uRay.value, dazzle], [0, 0]);
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  aim(post, env);
  assert.equal(uniforms.uRay.value, 0);
});

test('a light that is no number is said once', () => {
  const said = [],
    sun = { intensity: 2 },
    watch = createLightWatch({ sun }, text => said.push(text));
  watch();
  sun.intensity = NaN;
  watch();
  watch();
  assert.equal(said.length, 1);
  assert.match(said[0], /sun NaN/);
});

test('a marked wall stops who flies while it is shown, and is taken away with its space', async () => {
  const solids = createKeepOut(),
    added = [];
  let here = 'vale';
  const standing = createStandingSolids({
    solids: {
      add(solid) {
        added.push(solid);
        const away = solids.add(solid);
        return () => (added.splice(added.indexOf(solid), 1), away());
      },
    },
    isIn: space => space === here,
  });
  const group = new THREE.Group(),
    wall = markSolid(new THREE.Mesh(new THREE.BoxGeometry(10, 6, 1)));
  new THREE.Scene().add(group);
  wall.position.set(20, 3, 0);
  group.add(wall, new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4)));
  await standing.keepOutOfMarked('vale', group);
  assert.equal(added.length, 1);
  assert.ok(Math.abs(added[0].distance(20, 3, 2) - 1.5) < 0.05);
  assert.equal(added[0].active(), true);
  here = 'hill';
  assert.equal(added[0].active(), false);
  standing.release('vale');
  assert.equal(added.length, 0);
});

test('a place stands from its chapter until another, and gives way in the free world only where it yields', () => {
  const inn = { from: { book: 1, chapter: 4 }, until: { book: 2, chapter: 9 }, alsoWhile: 'the fire', notWhile: ['the feast'] };
  assert.equal(standsAt(inn), true);
  assert.equal(standsAt({ yields: true }), false);
  assert.equal(standsAt(inn, { book: 1, chapter: 3 }), false);
  assert.equal(standsAt(inn, { book: 1, chapter: 4 }), true);
  assert.equal(standsAt(inn, { book: 1, chapter: 4 }, 'the feast'), false);
  assert.equal(standsAt(inn, { book: 2, chapter: 9 }), false);
  assert.equal(standsAt(inn, { book: 2, chapter: 9 }, 'the fire'), true);
});

test('where a place stands, and who a person is', () => {
  assert.deepEqual(placeSpot({ off: [4, -10], arrive: [4, 2] }, { x: 100, z: 200 }), { x: 104, z: 190, ax: 104, az: 202, aup: undefined });
  assert.deepEqual(placeSpot({ xz: [1, 2] }), { x: 1, z: 2 });
  assert.equal(placeSpot({ off: [1, 1] }), null);
  const line = personLine({ plain: 'Human' });
  assert.equal(line({ race: 'Human, islander', role: 'Fisher' }), 'Islander · Fisher');
  assert.equal(line({ race: 'Human', role: 'Miller' }), 'Miller');
  assert.equal(line({ race: 'Dwarf', role: 'Smith' }, 'The Guild'), 'Dwarf · The Guild');
});

test('a scene is brought to a later second by small steps, and no further than its end', async () => {
  let at = 1,
    steps = 0;
  const step = seconds => ((at += seconds), steps++);
  assert.equal(await stepUntil({ at: () => at, until: 2, isPlaying: () => true, step }), true);
  assert.ok(Math.abs(at - 2) < 1e-3 && steps >= 20);
  assert.equal(await stepUntil({ at: () => at, until: 9, isPlaying: () => at < 3, step }), false);
  assert.ok(at < 3.1);
});
