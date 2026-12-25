import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Quaternion, Vector3 } from 'three';
import {
  evaluateBallisticLodge,
  sampleBallisticArc,
  sampleBallisticFlight,
  solveBallisticLodge,
} from 'roamwright/motion/physics/ballistic-arc.js';
import {
  compressHitStopPhase,
  meleeContactWeight,
  sampleMeleeRecoil,
  solveMeleeContactPoint,
} from 'roamwright/motion/fights/melee-contact.js';

test('compressHitStopPhase holds a brief monotonic steel-on-steel pause and recovers cleanly', () => {
  const duration = 1.1,
    contact = 0.45,
    pause = 0.055;
  assert.equal(compressHitStopPhase(0, duration, contact, pause), 0);
  assert.equal(compressHitStopPhase(contact, duration, contact, pause), contact);
  assert.equal(compressHitStopPhase(1, duration, contact, pause), 1);

  // Mid-way through the 55 ms hit-stop window, phase advances only slightly above contactPhase.
  const midHold = compressHitStopPhase(contact + 0.025, duration, contact, pause);
  assert.ok(midHold > contact && midHold < contact + 0.006);

  // Monotonically non-decreasing across the entire [0, 1] timeline.
  let previous = 0;
  for (let i = 1; i <= 200; i++) {
    const u = i / 200,
      mapped = compressHitStopPhase(u, duration, contact, pause);
    assert.ok(mapped >= previous - 1e-12, `expected monotonic phase at ${u}`);
    previous = mapped;
  }
});

test('solveMeleeContactPoint and meleeContactWeight place parry contact between attacker and defender', () => {
  const attacker = { x: 0, y: 1, z: 0, scale: 1, weaponLength: 1.0 },
    defender = { x: 0, y: 1, z: 1.35, scale: 1, weaponLength: 0.95, hasShield: true },
    clash = { x: 0, y: 0, z: 0 };

  const returned = solveMeleeContactPoint(clash, attacker, defender, { cutStyle: 'overhead', side: 1 });
  assert.equal(returned, clash);
  assert.ok(clash.z > attacker.z + 0.35 && clash.z < defender.z - 0.25);
  assert.ok(clash.y > 2.2 && clash.y < 2.7);

  assert.equal(meleeContactWeight(0.1, 0.45), 0);
  assert.ok(meleeContactWeight(0.46, 0.45) > 0.98);
  assert.equal(meleeContactWeight(0.85, 0.45), 0);
});

test('sampleMeleeRecoil scales torso jolt and grounded pushback for heavy blows and shields', () => {
  const light = { jolt: 0, torsoLean: 0, torsoTwist: 0, shieldCompression: 0, pushbackSpeed: 0 },
    heavyShield = { jolt: 0, torsoLean: 0, torsoTwist: 0, shieldCompression: 0, pushbackSpeed: 0 };

  sampleMeleeRecoil(light, -0.1);
  assert.equal(light.jolt, 0);
  assert.equal(light.pushbackSpeed, 0);

  sampleMeleeRecoil(light, 0.03, { heavy: false, hasShield: false });
  sampleMeleeRecoil(heavyShield, 0.03, { heavy: true, hasShield: true });
  assert.ok(heavyShield.jolt > light.jolt);
  assert.ok(heavyShield.pushbackSpeed > light.pushbackSpeed);
  assert.ok(heavyShield.torsoLean < light.torsoLean);

  sampleMeleeRecoil(heavyShield, 0.5, { heavy: true, hasShield: true });
  assert.equal(heavyShield.pushbackSpeed, 0);
});

test('sampleBallisticFlight and ballistic lodging track moving targets and wind sag', () => {
  const from = new Vector3(0, 1.5, 0),
    to = new Vector3(0, 1.5, 20),
    pos = new Vector3(),
    arcPos = new Vector3(),
    dir = new Vector3();

  sampleBallisticFlight(pos, dir, from, to, 0, 0.6, { gravity: 9.81, windX: 5, windZ: 0 });
  assert.ok(Math.abs(pos.x - from.x) < 1e-6);
  assert.ok(dir.y > 0 && dir.z > 0.8);

  sampleBallisticFlight(pos, dir, from, to, 0.5, 0.6, { gravity: 9.81, windX: 6, windZ: 0 });
  sampleBallisticArc(arcPos, from, to, 0.5, 0.6, 9.81);
  assert.ok(Math.abs(pos.y - arcPos.y) < 1e-6);
  assert.ok(pos.x > 0.03);
  assert.ok(Math.abs(dir.y) < 1e-6);

  sampleBallisticFlight(pos, dir, from, to, 1, 0.6, { gravity: 9.81, windX: 6, windZ: 0 });
  assert.ok(Math.abs(pos.z - 20) < 1e-6);
  assert.ok(dir.y < 0 && dir.z > 0.8);

  // Lodge into a target shield/bone matrix, then rotate and translate the target.
  const targetMatrix = new Matrix4().compose(new Vector3(0, 1.4, 20), new Quaternion(), new Vector3(1, 1, 1)),
    localPos = new Vector3(),
    localDir = new Vector3(),
    worldPos = new Vector3(),
    worldDir = new Vector3();

  solveBallisticLodge(localPos, localDir, {
    worldImpact: pos,
    worldDirection: dir,
    targetMatrixWorld: targetMatrix,
    penetrationMeters: 0.08,
  });
  const movedMatrix = new Matrix4().compose(
    new Vector3(2, 0.5, 21),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2),
    new Vector3(1, 1, 1),
  );
  evaluateBallisticLodge(worldPos, worldDir, localPos, localDir, movedMatrix);
  assert.ok(Math.abs(worldPos.x - (2 + localPos.z)) < 1e-5);
  assert.ok(worldDir.x > 0.8);
});

test('a blow drives the arms back at once and the trunk after them, neither within a frame', () => {
  const now = {},
    far = { jolt: 0, give: 0 };
  let last = { jolt: 0, give: 0 };
  for (let t = 0; t < 0.6; t += 1 / 60) {
    sampleMeleeRecoil(now, t);
    if (t > 0.01 && t < 0.06) assert.ok(now.give < now.jolt, `the trunk is ahead of the arms at ${t}`);
    assert.ok(Math.abs(now.give - last.give) < 0.2, `the trunk goes ${(now.give - last.give).toFixed(2)} in a frame`);
    for (const part of ['jolt', 'give']) far[part] = Math.max(far[part], now[part]);
    last = { ...now };
  }
  assert.ok(far.jolt > 0.7 && far.give > 0.7);
});
