import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Matrix4, Object3D, Vector3 } from 'three';
import { createRidingDeck } from '../motion/ships/riding-deck.js';
import { createRidingGroup } from '../rendering/ships/riding-group.js';

test('a riding deck is where it rides, heels with it, and ends at its sides', () => {
  const matrix = new Matrix4(),
    deck = createRidingDeck(matrix, { half: [2, 10], level: 1.8, heightAt: (x, z) => (z < -6 ? 3 : z > 8 ? -Infinity : 1.8) });
  assert.equal(deck(0, 0), 1.8);
  matrix.makeRotationY(Math.PI / 2).setPosition(100, 0.5, -40);
  assert.ok(Math.abs(deck(100, -40) - 2.3) < 1e-9);
  assert.ok(Math.abs(deck(92, -40) - 3.5) < 1e-9, 'her bow is where she looks');
  assert.equal(deck(109, -40), -Infinity); // no floor there
  assert.equal(deck(100, -36), -Infinity); // beside her
  assert.equal(deck(0, 0), -Infinity);
  matrix.makeRotationZ(0.1);
  assert.ok(Math.abs(deck(1, 0) - (1.8 / Math.cos(0.1) + Math.tan(0.1))) < 0.05);
});

test('what stands aboard goes with the matrix it was given', () => {
  const sea = new Group(),
    matrix = new Matrix4(),
    { group, ride } = createRidingGroup(sea, matrix, 'casks'),
    cask = new Object3D();
  cask.position.set(1, 2, 0);
  group.add(cask);
  sea.updateMatrixWorld(true);
  matrix.makeRotationY(Math.PI / 2).setPosition(10, 0, 0);
  ride();
  sea.updateMatrixWorld();
  const at = cask.getWorldPosition(new Vector3());
  assert.ok(Math.hypot(at.x - 10, at.y - 2, at.z + 1) < 1e-9);
});
