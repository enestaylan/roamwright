import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { canineRig } from '../geometry/animals/canine-body.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { earFlicks, earHears, noseWorks } from '../motion/animals/creature-face.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { buildCattle } from '../rendering/animals/animal-cattle-figure.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';

const STEP = 1 / 60;

test('the ears listen one by one, and the nose works in bursts with rests between', () => {
  let apart = 0,
    rests = 0,
    works = 0;
  for (let t = 0; t < 120; t += STEP) {
    if (Math.abs(earHears(t, 0.4, 0) - earHears(t, 0.4, 1)) > 0.5) apart++;
    assert.ok(Math.abs(earFlicks(t, 0.4, 0)) <= 1);
    const nose = noseWorks(t, 0.4);
    assert.ok(nose >= 0 && nose <= 1);
    if (nose === 0) rests++;
    else if (nose > 0.6) works++;
  }
  assert.ok(apart > 600 && rests > 2400 && works > 200, `${apart} ${rests} ${works}`);
});

test('a dog left to itself looks about, blinks, turns its ears and works its nose, smoothly; dead, nothing in its face moves', () => {
  for (const breed of ['wolf', 'hound', 'tiger']) {
    const { rig } = canineRig({ breed }),
      dog = { rig, group: { scale: { y: 1 } }, pose: 'idle', seed: 0.37, x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0 },
      face = () => [
        rig.bones[BONE.eyeL].rotation.y,
        Math.acos(Math.min(1, rig.bones[BONE.lidL].quaternion.w)),
        rig.bones[BONE.earL].rotation.y,
        rig.bones[BONE.lip].position.y,
      ],
      least = [9, 9, 9, 9],
      most = [-9, -9, -9, -9];
    for (let t = 0; t < 45; t += STEP) {
      caninePose(dog, STEP, t, null, null);
      face().forEach((v, i) => {
        least[i] = Math.min(least[i], v);
        most[i] = Math.max(most[i], v);
      });
    }
    assert.ok(
      most[0] - least[0] > 0.1 && most[1] > 0.3 && most[2] - least[2] > 0.15 && most[3] - least[3] > 1e-4,
      `${breed}: ${most} ${least}`,
    );
    dog.pose = 'dead';
    for (let t = 45; t < 49; t += STEP) caninePose(dog, STEP, t, null, null);
    const at = face();
    for (let t = 49; t < 55; t += STEP) {
      caninePose(dog, STEP, t, null, null);
      face().forEach((v, i) => assert.ok(Math.abs(v - at[i]) < 2e-3, `${breed}: ${i} moves`));
    }
  }
});

test('a hoofed beast glances and blinks as well, and dead it does neither', () => {
  const kinds = {
    cow: () => buildCattle('cow', [0, 0]),
    sheep: () => buildCattle('sheep', [0, 0]),
    camel: () => buildCattle('pack camel', [0, 0]),
    horse: () => rigHorseAtOnce(null, { hex: 0x6a4a32, cloth: 0x6a2a26, tack: false, build: 'horse', marked: false, detail: [0, 0] }),
  };
  const turned = q => 2 * Math.acos(Math.min(1, Math.abs(q.w)));
  for (const [kind, build] of Object.entries(kinds)) {
    const beast = build(),
      { rig } = beast,
      { eyeL, eyeR, lidL } = BONE,
      looks = [];
    let shut = 0,
      open = 9;
    rig.seed = 37;
    for (let t = 0; t < 45; t += STEP) {
      horsePose(beast, STEP, t, 0);
      looks.push(rig.bones[eyeL].getWorldQuaternion(new THREE.Quaternion()));
      const lid = turned(rig.bones[lidL].quaternion);
      shut = Math.max(shut, lid);
      open = Math.min(open, lid);
    }
    const most = Math.max(...looks.map(q => q.angleTo(looks[0])));
    assert.ok(shut > 0.8 * rig.lids[0].shut && open < 0.1, `${kind}: its lids ${open} to ${shut}`);
    assert.ok(most > 0.1, `${kind}: its eyes turn ${most}`);
    beast.down = 1;
    for (let t = 45; t < 50; t += STEP) horsePose(beast, STEP, t, 0);
    const at = [eyeL, eyeR, lidL].map(bone => rig.bones[bone].quaternion.clone());
    for (let t = 50; t < 55; t += STEP) horsePose(beast, STEP, t, 0);
    [eyeL, eyeR, lidL].forEach((bone, i) => assert.ok(rig.bones[bone].quaternion.angleTo(at[i]) < 0.02, `${kind}: ${bone} moves`));
  }
});
