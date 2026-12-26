import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDoorBodies, createDoorHands, createDoorSwing } from '../index.js';
import { createArmReach } from '../motion/bodies/arm-reach.js';

const person = more => ({ kind: 'human', space: 'hall', x: 0, y: 0, z: 0, move: null, group: { visible: true, scale: { y: 1 } }, ...more });

test('the doors know who is in the room, where their walk takes them and whether it ends there', () => {
  const walks = person({ move: { x1: 0, z1: 4, t: 1, dur: 5, wait: 0, out: 0.2 } }),
    goesOn = person({ move: { x1: 2, z1: 0, t: 0, dur: 2, wait: 0, out: 0 } }),
    waits = person({ move: { x1: 2, z1: 0, t: 0, dur: 2, wait: 1, out: 0 } }),
    elsewhere = person({ space: 'yard' }),
    hidden = person({ group: { visible: false, scale: { y: 1 } } });
  let guest = null;
  const bodies = createDoorBodies({ actors: [walks, elsewhere, goesOn, hidden, waits], space: () => 'hall', visitor: () => guest }),
    now = bodies(0.1);
  assert.equal(now.count, 3);
  assert.deepEqual([now.list[0].vx, now.list[0].vz, now.list[0].stopZ], [0, 1, 4]);
  assert.ok(now.list[1].vx === 1 && Number.isNaN(now.list[1].stopX));
  assert.equal(now.list[2].vx, 0);
  guest = { x: 1, y: 1.6, z: 2, vx: 0, vy: 0, vz: -3 };
  const again = bodies(0.1);
  assert.equal(again, now, 'one list, kept');
  assert.ok(again.count === 4 && again.list[3].visitor && again.list[3].vz === -3);
  goesOn.move = null;
  goesOn.x += 0.1;
  assert.ok(Math.abs(bodies(0.1).list[1].vx - 1) < 1e-9, 'one moved by something else goes as fast as it was moved');
  goesOn.x += 0.1;
  goesOn.fx_ = { fl: 0.4 };
  assert.equal(bodies(0.1).list[1].vx, 0, 'one startled back is not on the way anywhere');
});

// A figure of bare joints: shoulders at 1.45 m, arms of 0.3 and 0.3 m, facing -z.
function figure(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const a = { ...person({ x, z, built: true }), group, gripL: null, gripR: null };
  for (const [side, s] of [
    ['L', -1],
    ['R', 1],
  ]) {
    const arm = new THREE.Group(),
      fore = new THREE.Group(),
      hand = new THREE.Group();
    arm.position.set(s * 0.2, 1.45, 0);
    fore.position.y = -0.32;
    hand.position.y = -0.3;
    group.add(arm.add(fore.add(hand)));
    Object.assign(a, { ['arm' + side]: arm, ['fore' + side]: fore, ['hand' + side]: hand });
  }
  group.updateMatrixWorld(true);
  return a;
}

test('whoever a door opens for has a hand on the leaf as it goes, and lets go behind it', () => {
  const swing = createDoorSwing({ x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 0.9, height: 2.1, rest: 0 }),
    a = figure(0.45, 2),
    body = { x: 0.45, y: 0, z: 2, vx: 0, vz: -1.2, radius: 0.27, stopX: NaN, stopZ: NaN, actor: a },
    at = new THREE.Vector3(),
    lay = createDoorHands({
      reachArm: createArmReach({ elbowDirection: [0.5, -1, -0.4], minBend: -2.4, maxBend: 0 }),
      inHand: (who, _r, out, left) => (left ? who.handL : who.handR).getWorldPosition(out),
    });
  let nearest = Infinity;
  for (let t = 0; t < 4; t += 1 / 60) {
    body.z = a.z = a.group.position.z = body.z - 1.2 / 60;
    for (const joint of [a.armL, a.armR, a.foreL, a.foreR]) joint.rotation.set(0, 0, 0);
    a.group.updateMatrixWorld(true);
    swing.step(1 / 60, [body]);
    lay(swing, 1 / 60);
    const c = Math.cos(swing.angle),
      s = Math.sin(swing.angle);
    for (const hand of [a.handL, a.handR]) {
      hand.getWorldPosition(at);
      if (swing.angle) nearest = Math.min(nearest, Math.abs(-at.x * s + at.z * c) + Math.max(0, at.x * c + at.z * s - 0.9));
    }
  }
  assert.ok(nearest > 0.09 && nearest < 0.16, `a palm on the wood: ${nearest}`);
  assert.ok(Math.abs(a.armL.rotation.x) + Math.abs(a.armR.rotation.x) < 1e-6, 'and both hanging again');
});
