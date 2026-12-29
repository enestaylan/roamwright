// The white water of a fountain: as many drops as are asked for, thrown from the nozzle, and the water they fall into.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { basinArea, roundOutline } from '../geometry/ground/basin.js';
import { createBasinWater } from '../rendering/water/basin-water.js';
import { THROWN_DROPS, createThrownDrops } from '../rendering/water/thrown-drops.js';

const jet = { x: 1, y: 0.4, z: 2, speed: 6, rises: Math.PI / 2, foot: 0.4 };

test('a jet has its drops and its splashes, and leaves nothing behind', () => {
  const parent = new THREE.Group(),
    { count, mesh, dispose } = createThrownDrops({ parent, jets: [jet, { ...jet, drops: 100 }] }),
    share = 1 + THROWN_DROPS.splashes;
  assert.ok(Math.abs(count - (THROWN_DROPS.drops + 100) * share) <= 2, `${count}`);
  assert.equal(mesh.parent, parent);
  dispose();
  assert.equal(parent.children.length, 0);
});

test('jets with drops are thrown as drops, the others stay whole, and both ring the water', () => {
  const pool = jets => basinArea({ points: roundOutline(0, 0, 5), y: 0, jets }),
    parent = new THREE.Group(),
    mixed = createBasinWater({ parent, basins: [pool([{ x: 0, z: 0, high: 2 }, { x: 2, z: 0, high: 1, drops: 60 }])] }), // prettier-ignore
    whole = createBasinWater({ parent, basins: [pool([{ x: 0, z: 0, high: 2 }])] }),
    broken = createBasinWater({ parent, basins: [pool([{ x: 0, z: 0, high: 2, drops: 60 }])] });
  assert.equal(mixed.strikes.length, 2);
  assert.equal(broken.jets.length, 1);
  assert.equal(mixed.jets.length, whole.jets.length + 1);
  mixed.setJets(false);
  assert.ok(mixed.jets.every(({ visible }) => !visible));
});

test('water mirrors sky alone, and has no froth, unless it is told otherwise', () => {
  const basins = [basinArea({ points: roundOutline(0, 0, 5), y: 0 })],
    { mesh: plain } = createBasinWater({ basins }),
    { mesh: told } = createBasinWater({ basins, around: 0.2, foam: 0.8 }),
    read = ({ material }) => ['uBasinAround', 'uBasinFoam'].map(name => material.userData.uniforms[name].value);
  assert.deepEqual(read(plain), [0, 0]);
  assert.deepEqual(read(told), [0.2, 0.8]);
});
