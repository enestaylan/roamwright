import assert from 'node:assert/strict';
import test from 'node:test';
import { boundsFooting, boundsGroundSpan, rectFooting, rectGroundSpan } from '../geometry/ground/footing.js';

test('boundsGroundSpan and boundsFooting sample exact axis-aligned corners', () => {
  const ground = (u, v) => 10 + 0.25 * u - 0.5 * v;
  const span = boundsGroundSpan(ground, -4, 12, 2, 10);
  // min at (u=-4, v=10): 10 - 1 - 5 = 4; max at (u=12, v=2): 10 + 3 - 1 = 12
  assert.equal(span.min, 4);
  assert.equal(span.max, 12);

  const foot = boundsFooting(ground, { u0: -4, u1: 12, v0: 2, v1: 10, sink: 0.6, lift: 1.5 });
  assert.equal(foot.foot, 3.4);
  assert.equal(foot.top, 13.5);
});

test('rectGroundSpan and rectFooting match rotated corner sampling', () => {
  const ground = (u, v) => 5 + 0.3 * u + 0.4 * v;
  const u = 10;
  const v = -6;
  const w = 14;
  const d = 8;
  const rot = 0.42;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const corners = [-1, 1].flatMap(a =>
    [-1, 1].map(b => ground(u + ((a * w) / 2) * cos - ((b * d) / 2) * sin, v + ((a * w) / 2) * sin + ((b * d) / 2) * cos)),
  );
  const expectedMin = Math.min(...corners);
  const expectedMax = Math.max(...corners);

  const span = rectGroundSpan(ground, u, v, { width: w, depth: d, rot });
  assert.ok(Math.abs(span.min - expectedMin) < 1e-12);
  assert.ok(Math.abs(span.max - expectedMax) < 1e-12);

  const f = rectFooting(ground, u, v, { width: w, depth: d, rot, sink: 0.4, lift: 0.9 });
  assert.ok(Math.abs(f.foot - (expectedMin - 0.4)) < 1e-12);
  assert.ok(Math.abs(f.top - (expectedMax + 0.9)) < 1e-12);

  // Unrotated fast path matches boundsGroundSpan exactly
  const unrot = rectGroundSpan(ground, u, v, { width: w, depth: d, rot: 0 });
  const bounds = boundsGroundSpan(ground, u - w / 2, u + w / 2, v - d / 2, v + d / 2);
  assert.deepEqual(unrot, bounds);
});
