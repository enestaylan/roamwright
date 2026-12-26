// Someone met face to face, a place's card, and what a tap on the world meets.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createScreenPicker } from '../rendering/marks/screen-pick.js';
import { until } from '../runtime/frames/wait-until.js';
import { beforeSomeone, lookAtSomeone } from '../runtime/visitor/before-someone.js';
import { createPlaceCards } from '../runtime/visitor/place-cards.js';

test('the visitor stands a few paces before someone and looks at them, from the air where nobody can walk to', () => {
  const at = beforeSomeone({ x: 40, z: -20, yaw: 0 });
  assert.deepEqual(at, { x: 40, z: -16, lookX: 40, lookZ: -20 });
  const eyes = { x: 40, y: 1.7, z: -16 },
    miller = { x: 40, y: 0, z: -20, height: 1.8 },
    met = lookAtSomeone(eyes, miller, { floor: 1.7, mayFly: true });
  assert.deepEqual([met.fly, met.y], [false, 1.7]);
  assert.ok(met.pitch < 0 && met.pitch > -0.2, 'a little down, at their breast');
  const aloft = lookAtSomeone(eyes, { ...miller, y: 9 }, { floor: 1.7, mayFly: true });
  assert.ok(aloft.fly && aloft.y > 9 && aloft.y < 11);
  assert.equal(lookAtSomeone(eyes, { ...miller, y: 9 }, { floor: 1.7 }).fly, false, 'where nobody can fly they look up');
  assert.equal(lookAtSomeone(eyes, miller, { floor: 1.7, isFlying: true }).y, 1.735);
});

test("a place's card offers the way there until the visitor is there, by foot or set down at it", () => {
  const visitor = { space: 'haven', x: 0, z: 0 },
    shown = [],
    went = [],
    cards = createPlaceCards({
      card: { show: told => shown.push(told) },
      visitor: () => visitor,
      read: place => went.push('read ' + place.name),
    });
  cards.leadBy(place => went.push(place.name));
  const mill = { name: 'The Old Mill', kind: 'Mill', x: 30, z: 40, ax: 30, az: 30, desc: 'It grinds.' };
  cards.show(mill);
  assert.equal(shown[0].tag.text(), '50 paces away');
  shown[0].acts.go();
  shown[0].acts.read();
  assert.deepEqual(went, ['The Old Mill', 'read The Old Mill']);
  Object.assign(visitor, { x: 30, z: 28 });
  assert.equal(shown[0].tag.text(), 'You are here', 'the card that is up follows them');
  cards.show(mill);
  assert.equal(shown[1].acts.go, false);

  const town = { name: 'The Town', x: 500, z: 500, ax: 500, az: 500 };
  cards.show(town, { hasArrived: true, seconds: 4 });
  assert.deepEqual([shown[2].tag.text(), shown[2].seconds, shown[2].acts.go, shown[2].acts.read], ['You are here', 4, false, false]);
  assert.equal(cards.arrivedAt(), 'The Town');
  visitor.x += 20;
  assert.equal(cards.arrivedAt(), undefined);
  assert.equal(cards.standsAt(town), false);
});

test('a tap meets the person before the name behind them, then the name, then nothing', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  camera.updateMatrixWorld(true);
  const met = [],
    crowd = [{ id: 'hero', x: 0, y: -1, z: -15, dist: 15, height: 1.8, group: { visible: true } }],
    tap = createScreenPicker({
      camera,
      view: () => ({ width: 1280, height: 720 }),
      actors: () => crowd,
      tags: () => [{ id: 'gate', x: 0, y: 0, z: -20, d: 20, a: 0.9, tw: 0.5, sp: { visible: true, scale: { x: 0.2, y: 0.04 } } }],
      onActor: ({ id }) => met.push(id),
      onTag: ({ id }) => met.push(id),
      onNothing: () => met.push('nothing'),
    });
  assert.equal(tap(640, 360).id, 'hero');
  crowd.length = 0;
  assert.equal(tap(640, 358).id, 'gate');
  assert.equal(tap(10, 10), null);
  assert.deepEqual(met, ['hero', 'gate', 'nothing']);
});

test('a wait ends as soon as it is so, and gives up in time', async () => {
  let looks = 0;
  const waited = [],
    wait = async ms => void waited.push(ms);
  assert.equal(await until(() => ++looks > 2, { every: 10, wait }), true);
  assert.deepEqual(waited, [10, 10]);
  assert.equal(await until(() => false, { every: 10, most: 30, wait }), false);
  assert.equal(waited.length, 5);
});
