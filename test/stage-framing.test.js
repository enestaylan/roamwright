import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createCameraTrackSampler } from 'roamwright/rendering/camera/camera-track.js';
import {
  backlitGlarePenalty,
  bystanderEdgePenalty,
  conversationBearings,
  ensureHeadroom,
  masterHoldsReveal,
} from 'roamwright/rendering/camera/stage-framing.js';

test('ensureHeadroom lifts low chest aims so close subjects keep top headroom', () => {
  const cam = new Vector3(1.35, 1.37, 1.55);
  const aim = new Vector3(0, 1.07, 1);
  const adjustedY = ensureHeadroom(cam, aim, 1.9, 52.5, 0.1);
  assert.ok(adjustedY > 1.3 && adjustedY < 1.4, `expected lifted aim near 1.33, got ${adjustedY}`);
  // Verify the resulting vertical NDC of headTopY is <= 0.80 (10% headroom).
  const horiz = Math.hypot(aim.x - cam.x, aim.z - cam.z);
  const pitch = Math.atan2(aim.y - cam.y, horiz);
  const alphaTop = Math.atan2(1.9 - cam.y, horiz);
  const ndcTop = Math.tan(alphaTop - pitch) / Math.tan((52.5 * Math.PI) / 360);
  assert.ok(ndcTop <= 0.8001, `expected ndcTop <= 0.8, got ${ndcTop}`);
});

test('bystanderEdgePenalty flags figures sliced on the vertical frame border and passes clean views', () => {
  const cam = new Vector3(0, 1.6, 5);
  const aim = new Vector3(0, 1.5, 0);
  const fov = 30;
  const aspect = 16 / 9;
  const tanX = Math.tan((fov * Math.PI) / 360) * aspect;
  // Place a bystander right at ndcX = 0.96 at z = 1 (4 m from camera).
  const borderX = 4 * tanX * 0.96;
  const edgeBystander = [{ x: borderX, y: 0, z: 1, height: 1.9, radius: 0.28 }];
  const clearBystander = [{ x: 4 * tanX * 1.35, y: 0, z: 1, height: 1.9, radius: 0.28 }];
  assert.ok(bystanderEdgePenalty(cam, aim, fov, aspect, edgeBystander, 5) >= 2);
  assert.equal(bystanderEdgePenalty(cam, aim, fov, aspect, clearBystander, 5), 0);
});

test('conversationBearings preserves the 180-degree stage side across reverse cuts', () => {
  const a = { x: 0, z: 0 };
  const b = { x: 0, z: 3 };
  const master = { x: 8, z: 1.5 }; // +x side of the a <-> b axis
  const forA = conversationBearings(a, b, master);
  const forB = conversationBearings(b, a, master);
  for (const angle of forA) assert.ok(Math.sin(angle) > 0, 'camera for A stays on +x side');
  for (const angle of forB) assert.ok(Math.sin(angle) > 0, 'reverse camera for B also stays on +x side');
});

test('backlitGlarePenalty penalizes low direct-sun silhouettes and upward sky tilts', () => {
  const cam = new Vector3(0, 1.5, 4);
  const aim = new Vector3(0, 1.5, 0);
  const sunBehindSubject = new Vector3(0, 0.2, -0.98).normalize();
  const sunBehindCamera = new Vector3(0, 0.3, 0.95).normalize();
  assert.ok(backlitGlarePenalty(cam, aim, sunBehindSubject, 1) > 1.5);
  assert.equal(backlitGlarePenalty(cam, aim, sunBehindCamera, 1), 0);
});

test('trackState and masterHoldsReveal protect cuts, sweeps, aerials, explicit lenses and landmarks', () => {
  const sample = createCameraTrackSampler((name, out) => out.set(0, 100, -200));
  const origin = { x: 0, y: 0, z: 0 };
  const pos = new Vector3(),
    aim = new Vector3(),
    state = {};
  const keys = [
    [0, 0, 2, 10, 0, 1.5, 0],
    [4, 24, 2, 10, 24, 1.5, 0],
    [4.1, 0, 15, -25, 0, 1, 8, true],
    [10, 0, 2, 8, '@landmark', 0, 0, true, 36],
  ];
  sample(keys, 2, origin, pos, aim, state);
  assert.ok(state.speed > 5, `expected fast pan speed, got ${state.speed}`);
  assert.equal(masterHoldsReveal(pos, aim, { x: 12, y: 1.5, z: 0 }, state, 1), true, 'fast sweep holds master');

  sample(keys, 4.5, origin, pos, aim, state);
  assert.ok(state.sinceCut < 0.5);
  assert.equal(masterHoldsReveal(pos, aim, { x: 0, y: 1.5, z: 8 }, state, 1), true, 'recent cut & aerial hold master');

  // Landmark pit reveal: master aims 20 m away from any cast member.
  sample(keys, 0, origin, pos, aim, state);
  assert.equal(masterHoldsReveal(pos, new Vector3(60, -6, -24), { x: 55, y: 1.5, z: -5 }, state, 19), true);
});
