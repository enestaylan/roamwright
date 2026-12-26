import test from 'node:test';
import assert from 'node:assert/strict';
import { createDismount } from '../motion/people/dismount.js';

const seat = { x: 2, y: 1.6, z: 6, rx: -0.2, ry: 3.1, rz: 0.35 };
const ground = { x: 0, z: 5.8, ry: -3, negativeY: 0.5, positiveY: 0.65 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10);

test('a banked seat, shortest turn, both exit sides and repeatable seeks', () => {
  const sample = createDismount(seat, ground, 1);
  const out = sample(-1);
  for (const k in seat) near(out[k], seat[k]);
  assert.equal(out.unfold, 0);
  const mid = { ...sample(0.43) };
  assert.ok(mid.y > seat.y && mid.ry > seat.ry && mid.rz < 0);
  near(mid.tuck, 1);
  near(mid.load, 0);
  near(sample(0.7).tuck + sample(0.7).unfold, 1);
  assert.ok(sample(0.75).ry > Math.PI);
  near(sample(1).load, 1);
  assert.ok(createDismount(seat, ground, -1)(0.43).rz > 0);
  assert.equal(sample(1), out);
  near(Math.cos(out.ry), Math.cos(ground.ry));
  assert.deepEqual(sample(0.43), mid);
});

test('both feet hold their marks across the slope through flexion and recovery', () => {
  const sample = createDismount(seat, ground, 1);
  const contact = sample(0.79).y;
  const bend = sample(0.92).y;
  assert.ok(bend < contact && sample(1).y > bend);
  for (let i = 79; i <= 105; i++) {
    const p = sample(i / 100);
    near(p.x, ground.x);
    near(p.z, ground.z);
    near(p.unfold, 1);
    near(p.y - p.negative, ground.negativeY);
    near(p.y - p.positive, ground.positiveY);
    near(p.rz, 0);
    near(p.rx, 0);
  }
});
