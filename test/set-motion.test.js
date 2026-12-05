import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSetMotion } from '../motion/set-motion.js';
import { createFigureLocomotion } from '../motion/figure-locomotion.js';
import { buildTimberBay } from '../geometry/timber-bay.js';
import { buildTimberDeck } from '../geometry/timber-deck.js';
import { GB } from '../geometry/builder.js';
import { createSwingGate } from '../rendering/swing-gate.js';
import { MeshStandardMaterial, Vector3 } from 'three';

test('a set motion applies the last pose even when a frame spans several keys', () => {
  const states = [];
  const motion = createSetMotion(2, pose => states.push(Array.from(pose)));
  motion.play([
    [0, 0, 1],
    [1, 2, 1, t => t * t],
    [2, 4, 3],
  ]);
  motion.tick(0.5);
  motion.tick(1.5);
  motion.tick(1);
  motion.reset();
  assert.deepEqual(states, [
    [0, 1],
    [0.5, 1],
    [4, 3],
    [0, 0],
  ]);
});

test('a passenger walks in the frame of a translating deck without inheriting its walking speed', () => {
  const locomotion = createFigureLocomotion(),
    deck = { x: 0, z: 0 },
    passenger = {
      kind: 'human',
      x: 0,
      y: 2,
      z: 0,
      px: 0,
      pz: 0,
      fixY: 2,
      move: null,
      speed: 0,
      fwd: 0,
      side: 0,
      slope: 0,
      yaw: Math.PI / 2,
      turn: NaN,
      spin: 0,
    };
  const tick = () => {
    deck.x += 0.2;
    locomotion.travel(passenger, 0.05);
  };
  locomotion.setCarrier(passenger, deck);
  tick();
  assert.equal(passenger.x, 0.2);
  assert.equal(passenger.speed, 0);
  passenger.move = locomotion.newMove(passenger, 2.2, 0, 2);
  for (let i = 0; i < 45; i++) tick();
  assert.ok(Math.abs(passenger.x - deck.x - 2) < 1e-8);
  assert.equal(passenger.y, 2);
  assert.equal(passenger.z, 0);
  assert.equal(passenger.move, null);
  assert.ok(passenger.speed < 0.25);
});

test('a timber bay puts infill, roof and floor framing in separate stores', () => {
  const bay = { wood: new GB(), cloth: new GB(), roof: new GB() };
  buildTimberBay(bay, { z0: -1, z1: 1, width: 4, floor: 0.3, eaves: 2.6, rise: 0.5, front: true }, () => 0.5);
  for (const part of Object.values(bay)) {
    const position = part.parts().position;
    assert.ok(position.length > 0);
    assert.ok(position.every(Number.isFinite));
  }
});

test('timber floats remain under the boards and opened gate leaves clear the passage', () => {
  const wood = new GB();
  buildTimberDeck(wood, { width: 4, length: 8, top: 0.3, bottom: -0.28, floats: true }, () => 0.5);
  const positions = wood.parts().position;
  for (let i = 2; i < positions.length; i += 3) assert.ok(Math.abs(positions[i]) < 4.25);

  const timber = new MeshStandardMaterial({ vertexColors: true });
  const gate = createSwingGate({ width: 6, height: 4, wood: timber, iron: timber, random: () => 0.5 });
  const [left, right] = gate.group.children;
  assert.equal(left.localToWorld(new Vector3(3, 0, 0)).x, 0);
  assert.equal(right.localToWorld(new Vector3(-3, 0, 0)).x, 0);
  gate.open(1);
  assert.ok(left.localToWorld(new Vector3(3, 0, 0)).x < -2.7);
  assert.ok(right.localToWorld(new Vector3(-3, 0, 0)).x > 2.7);
});
