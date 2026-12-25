import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { wearRemoteSkin } from '../rendering/animals/remote-skin.js';

const counted = () => {
  const geometry = new THREE.BufferGeometry();
  geometry.gone = 0;
  geometry.addEventListener('dispose', () => geometry.gone++);
  return geometry;
};

test('A far beast is given its lightest skin once, wears it past the edge, and takes its own back nearer', async () => {
  const own = counted(),
    light = counted(),
    mesh = new THREE.Mesh(own);
  let orders = 0;
  const wear = wearRemoteSkin(mesh, () => (orders++, Promise.resolve(light)), [100, 110]);
  wear(90, 1);
  assert.equal(orders, 0, 'nothing is made for one that is near');
  wear(120, 1);
  assert.equal(mesh.geometry, own, 'it wears its own until the other has come');
  await null;
  wear(120, 1);
  assert.equal(mesh.geometry, light);
  wear(105, 1);
  assert.equal(mesh.geometry, light, 'between the two edges it keeps what it wears');
  wear(95, 1);
  assert.equal(mesh.geometry, own);
  wear(105, 1);
  assert.equal(mesh.geometry, own);
  wear(120, 2);
  assert.equal(mesh.geometry, own, 'a long lens brings it near');
  wear(300, 2);
  assert.equal(mesh.geometry, light);
  assert.equal(orders, 1);
});

test('Both skins are let go together, whichever is worn, and one that comes too late as well', async () => {
  const own = counted(),
    light = counted(),
    mesh = new THREE.Mesh(own),
    wear = wearRemoteSkin(mesh, () => Promise.resolve(light));
  wear(500, 1);
  await null;
  wear(500, 1);
  mesh.geometry.dispose();
  assert.ok(own.gone > 0 && light.gone > 0);
  const late = counted(),
    other = new THREE.Mesh(counted()),
    wearOther = wearRemoteSkin(other, () => Promise.resolve(late));
  wearOther(500, 1);
  other.geometry.dispose();
  await null;
  assert.equal(late.gone, 1);
});

test('A skin that could not be made leaves the beast its own and is not asked for again', async () => {
  const mesh = new THREE.Mesh(counted()),
    own = mesh.geometry;
  let orders = 0;
  const wear = wearRemoteSkin(mesh, () => (orders++, Promise.reject(new Error('no worker'))));
  for (let i = 0; i < 3; i++) {
    wear(500, 1);
    await null;
  }
  assert.equal(mesh.geometry, own);
  assert.equal(orders, 1);
});
