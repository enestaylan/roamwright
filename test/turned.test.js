import assert from 'node:assert/strict';
import test from 'node:test';
import { drawsBetween, mulberry32 } from 'roamwright/math/numbers/random.js';
import { heightsFrom, mirrorPlaces, turnedAbout } from 'roamwright/math/plane/turned.js';
import { showSites } from 'roamwright/runtime/towns/effect-sites.js';
import * as THREE from 'three';

test('mirrored rows reflect headings and keep the two sides in placement order', () => {
  const row = [
    [2, 7, 0.5],
    [5, -1],
  ];
  assert.deepEqual(mirrorPlaces(row), [
    [2, 7, 0.5],
    [-2, 7, -0.5],
    [5, -1, 0],
    [-5, -1, -0],
  ]);
  const opposite = places => mirrorPlaces(places, { axis: 4, paired: false });
  assert.deepEqual(opposite(row), [
    [6, 7, -0.5],
    [3, -1, -0],
  ]);
  assert.deepEqual(opposite(opposite(row)), [
    [2, 7, 0.5],
    [5, -1, 0],
  ]);
});

test('a point of a turned frame lies where an object turned so carries it, and the other way round by the turn below nought', () => {
  const random = mulberry32(8),
    draw = drawsBetween(random);
  for (let i = 0; i < 400; i++) {
    const [x, z, along, across, turn] = [draw(-4e3, 4e3), draw(-4e3, 4e3), draw(-30, 30), draw(-30, 30), draw(-9, 9)],
      object = new THREE.Object3D(),
      [px, pz] = turnedAbout(x, z, turn)(along, across),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    object.position.set(x, 0, z);
    object.rotation.y = turn;
    object.updateMatrixWorld();
    const carried = new THREE.Vector3(along, 0, across).applyMatrix4(object.matrixWorld);
    assert.ok(Math.abs(carried.x - px) < 1e-9 && Math.abs(carried.z - pz) < 1e-9);
    // to the last bit: what was written out by hand before gives the same meshes
    assert.deepEqual(turnedAbout(x, z, -turn)(along, across), [x + along * cos - across * sin, z + along * sin + across * cos]);
  }
});

test("a place's own heights are read at the world's coordinates", () => {
  const hill = heightsFrom({ x: 1200, z: -340 }, (x, z) => 10 - Math.hypot(x, z));
  assert.equal(hill(1200, -340), 10);
  assert.equal(hill(1203, -336), 5);
});

test('draws lie between the two numbers and go on along the one stream', () => {
  const stream = mulberry32(3),
    draw = drawsBetween(mulberry32(3));
  for (let i = 0; i < 50; i++) assert.equal(draw(-4, 6), -4 + stream() * 10);
});

test("a set's sites are out once while it is shown and leave the others' order alone when it goes", () => {
  const [lamp, fire, mist, smoke] = ['lamp', 'fire', 'mist', 'smoke'].map(type => ({ type })),
    list = [lamp, fire, smoke];
  showSites(list, [fire, mist], true);
  showSites(list, [fire, mist], true);
  assert.deepEqual(list, [lamp, fire, smoke, mist]);
  showSites(list, [fire, mist], false);
  showSites(list, [fire, mist], false);
  assert.deepEqual(list, [lamp, smoke]);
});
