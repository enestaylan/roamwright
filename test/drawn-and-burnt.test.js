// Lights drawn together, a hole that cools, surf far off, a crown laid down and a builder that keeps a way clear.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, Vector3 } from 'three';
import { keptSink } from '../geometry/builder/kept-sink.js';
import { laidCrown } from '../geometry/plants/laid-crown.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createBlownOff } from '../rendering/effects/blown-off.js';
import { createBurntHole } from '../rendering/effects/burnt-hole.js';
import { surfSpray } from '../rendering/effects/surf-spray.js';
import { createDrawnLights } from '../rendering/light/drawn-lights.js';

test('the lights hang between their sites and the middle, then go into it and out', () => {
  const { points, step } = createDrawnLights({ sites: [[10, 0, 0]], count: 50, pointScale: { value: 1 }, random: mulberry32(1) });
  step(5);
  assert.ok(points.visible && points.scale.x === 1);
  step(12);
  assert.ok(!points.visible && points.scale.x < 0.02);
});

test('the rim of a burnt hole cools', () => {
  const { group, cool } = createBurntHole({ gone: 0.1, alight: 0.12, charred: 0.2 }),
    red = seconds => (cool(seconds), group.children[1].material.color.r);
  assert.ok(red(0) > 1 && red(60) < 0.1);
});

test('surf breaks at its line and as often as told', () => {
  const drops = [],
    surf = surfSpray((...drop) => drops.push(drop), { z: -100, level: 1, crests: 3, every: 0.1 });
  for (let i = 0; i < 10; i++) surf(0.05);
  assert.equal(drops.length, 15);
  assert.ok(drops.every(([, y, z, , , up]) => y === 1 && Math.abs(z + 100) < 8 && up >= 2 && up <= 8));
});

test('a crown lies along the ground the way its tree fell', () => {
  const at = laidCrown({ x: 2, z: 3, away: Math.PI, high: 10, thick: 1, tall: 5, groundAt: x => x * 0.1, random: mulberry32(2) }),
    top = new Vector3(0, 5, 0).applyMatrix4(at);
  assert.ok(at.determinant() > 0 && Math.abs(top.x + 8) < 1e-6 && Math.abs(top.z - 3) < 1e-6 && Math.abs(top.y + 0.5) < 1e-6);
});

test('a kept way stays clear', () => {
  const kept = [],
    sink = keptSink({ add: (shape, tone, at) => kept.push(at.elements[12]) }, x => Math.abs(x) > 1);
  for (const x of [-2, 0, 0.5, 3]) sink.add(null, null, new Matrix4().makeTranslation(x, 0, 0));
  assert.deepEqual(kept, [-2, 3]);
});

test('what the wind blows off draws away faster and faster, is lost to sight, and can be put back', () => {
  const group = new Group(),
    dust = createBlownOff(group, { up: 1, gains: 0.5, lasts: 4 });
  dust.step(1);
  assert.equal(group.position.length(), 0, 'it hangs until it is sent');
  dust.set(true);
  dust.step(2);
  assert.deepEqual(group.position.toArray(), [0, 2, 2]);
  dust.step(2);
  assert.ok(!group.visible && dust.isGone());
  dust.set(false);
  assert.ok(group.visible && group.position.length() === 0);
});
