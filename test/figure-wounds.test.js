import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WOUNDS, addFigureWound } from '../rendering/materials/figure-wounds.js';
import { createProjectilePool } from '../rendering/films/scene-projectiles.js';

// A figure whose trunk bone was drawn standing at x 4 (its skin matrix carries the built figure there).
function figure(x = 4) {
  const chest = new THREE.Object3D(),
    boneMatrices = new Float32Array(16 * 2);
  new THREE.Matrix4().identity().toArray(boneMatrices, 0);
  new THREE.Matrix4().makeTranslation(x, 0, 0).toArray(boneMatrices, 16);
  return {
    wounds: new Float32Array(4 * WOUNDS),
    hi: { skeleton: { bones: [new THREE.Object3D(), chest], boneMatrices }, matrixWorld: new THREE.Matrix4() },
    chest,
  };
}

test('a wound lies where the figure was struck, in its built space, and goes where its trunk goes', () => {
  const actor = figure(4);
  assert.equal(addFigureWound(actor, 4.2, 1.3, 0.1, 0.09), true);
  assert.deepEqual(
    Array.from(actor.wounds.slice(0, 4)).map(v => Math.round(v * 1e4) / 1e4),
    [0.2, 1.3, 0.1, 0.09],
  );
  assert.equal(actor.wounds[7], 0, 'the next place is empty');
  assert.equal(addFigureWound({ wounds: actor.wounds }, 0, 0, 0), false, 'no figure, no wound');
  assert.equal(addFigureWound(null, 0, 0, 0), false);
});

test("a wound is taken out of the mesh's place in the world and out of its bind as well", () => {
  const actor = figure(0);
  actor.hi.matrixWorld.makeTranslation(100, 0, -50); // the figure stands in a far corner of the world
  actor.hi.bindMatrix = new THREE.Matrix4().makeTranslation(0, 0.5, 0);
  actor.hi.bindMatrixInverse = actor.hi.bindMatrix.clone().invert();
  addFigureWound(actor, 100.3, 1.5, -49.9);
  assert.deepEqual(
    Array.from(actor.wounds.slice(0, 3)).map(v => Math.round(v * 1e4) / 1e4),
    [0.3, 1.5, 0.1],
  );
});

test('the seventh wound takes the place of the first', () => {
  const actor = figure(0);
  for (let i = 0; i < WOUNDS + 1; i++) addFigureWound(actor, i, 1, 0);
  assert.equal(actor.wounds[0], WOUNDS, 'the oldest is replaced');
  assert.equal(actor.wounds[4], 1);
  assert.equal(actor.wounds[4 * (WOUNDS - 1)], WOUNDS - 1);
});

test('a shaft lodging in a body places a wound before the world hears of the hit', () => {
  const scene = new THREE.Scene(),
    group = new THREE.Group(),
    chest = new THREE.Object3D(),
    handR = new THREE.Object3D(),
    handL = new THREE.Object3D();
  chest.position.set(0, 1.2, 0);
  group.add(chest, handR, handL);
  group.position.set(12, 0, 0);
  group.updateMatrixWorld(true);
  const base = { active: true, pose: 'idle', height: 1.8, kind: 'human', def: { look: {}, role: '' }, group, handR, handL, chest },
    target = { ...base, id: 't', x: 12, y: 0, z: 0, ...figure(12) },
    archer = { ...base, id: 'a', x: 0, y: 0, z: 0, group: new THREE.Group(), def: { look: { item: 'bow' }, role: '' } };
  let heard = null;
  const pool = createProjectilePool({
    scene,
    actors: { a: archer, t: target },
    onBodyHit: () => (heard = Array.from(target.wounds.slice(0, 4))),
  });
  pool.launch('arrow', 'a', 't', 0.25);
  for (let i = 0; i < 15; i++) pool.update(0.04);
  assert.ok(heard, 'the hit was heard');
  assert.ok(heard[3] > 0, 'its wound was already placed');
  pool.dispose();
});
