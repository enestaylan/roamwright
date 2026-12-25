import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { advanceTranslation, createPropCarriers } from '../rendering/films/prop-carriers.js';

const move = () => ({ t: 0, dur: 2, x0: 0, y0: 0, z0: 0, x: 4, y: 0, z: 0, s0: 1, s: 1 });

test('a carrier moves ahead on its own and lets go of its move at the end', () => {
  const p = { obj: new THREE.Object3D(), tw: move(), carrier: false };
  const carriers = createPropCarriers(() => p);
  assert.equal(carriers.carrierPosition('deck'), p.obj.position);
  assert.equal(carriers.carrierPosition('deck'), p.obj.position);
  carriers.advanceCarriers(1);
  assert.equal(p.obj.position.x, 2);
  carriers.advanceCarriers(1);
  assert.equal(p.obj.position.x, 4);
  assert.equal(p.tw, null);
  carriers.clearCarriers();
  assert.equal(p.carrier, false);
});

test('advanceTranslation eases between the ends', () => {
  const p = { obj: new THREE.Object3D(), tw: move() };
  advanceTranslation(p, p.tw, 0.25);
  assert.ok(p.obj.position.x > 0 && p.obj.position.x < 1);
  assert.ok(p.tw);
});

test('the object that carries is told once it is there, again when it is built anew, and none at the end', () => {
  const first = new THREE.Object3D(),
    built = new THREE.Object3D(),
    p = { obj: first, tw: null, carrier: false },
    told = [];
  const carriers = createPropCarriers(
    () => p,
    object => told.push(object),
  );
  carriers.advanceCarriers(1);
  carriers.carrierPosition('deck');
  carriers.advanceCarriers(1);
  carriers.advanceCarriers(1);
  p.obj = built;
  carriers.advanceCarriers(1);
  carriers.clearCarriers();
  assert.deepEqual(told, [first, built, null]);
});
