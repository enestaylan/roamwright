import assert from 'node:assert/strict';
import test from 'node:test';
import { canineBodies, canineRig, WITHERS } from '../geometry/animals/canine-body.js';
import { isHair } from '../geometry/animals/coat-shares.js';
import { buildCanineAtOnce } from '../rendering/animals/animal-canine-figure.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { beastHabit } from '../motion/animals/beast-habits.js';
import { BONE, LEGS } from '../motion/animals/quadruped-rig.js';

const KINDS = ['cat', 'tiger', 'bear', 'rat', 'ape', 'boar'],
  bodies = Object.fromEntries(KINDS.map(breed => [breed, canineBodies({ breed })]));

const span = (position, axis, of = () => true) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let v = 0; v < position.length / 3; v++) {
    if (!of(v)) continue;
    lo = Math.min(lo, position[v * 3 + axis]);
    hi = Math.max(hi, position[v * 3 + axis]);
  }
  return [lo / WITHERS, hi / WITHERS];
};
const tailBones = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4];

function measured(breed) {
  const [, near] = bodies[breed],
    { rig } = canineRig({ breed }),
    { position, skinIndex } = near,
    bone = v => skinIndex[v * 4],
    body = v => !tailBones.includes(bone(v)),
    tail = span(position, 2, v => !body(v));
  return {
    rig,
    long: (([a, b]) => b - a)(span(position, 2, v => body(v) && position[v * 3 + 1] > 0.12 * WITHERS)),
    wide: (([a, b]) => b - a)(span(position, 0, v => [BONE.root, BONE.ribs, BONE.chest].includes(bone(v)))),
    low: span(position, 1)[0],
    tail: tail[1] - tail[0],
  };
}

test('a cat, a tiger, a bear, a rat, an ape and a boar keep the measured proportions of their kind', () => {
  // nose to rump and breadth of the barrel, against the height of the withers (a rat's against its arched back)
  const real = {
    cat: [1.75, 2.05, 0.3, 0.48],
    tiger: [1.85, 2.15, 0.36, 0.52],
    bear: [1.65, 2.0, 0.42, 0.62],
    rat: [2.5, 3.05, 0.65, 0.95],
    ape: [1.05, 1.4, 0.4, 0.6],
    boar: [1.45, 1.85, 0.34, 0.5],
  };
  for (const breed of KINDS) {
    const { long, wide, low } = measured(breed),
      [l0, l1, w0, w1] = real[breed];
    assert.ok(long > l0 && long < l1, `${breed}: ${long.toFixed(2)} long`);
    assert.ok(wide > w0 && wide < w1, `${breed}: ${wide.toFixed(2)} broad`);
    assert.ok(low >= 0 && low < 0.01, `${breed} stands on the ground (${low})`);
  }
  assert.ok(measured('cat').tail > 0.75 && measured('rat').tail > 1.9 && measured('bear').tail < 0.2, 'tails of their length');
  // a bear and a rat stand on the whole hind foot, the cats on their toes
  const hock = breed => canineRig({ breed }).joints[LEGS[2] + 2][1] / WITHERS;
  assert.ok(hock('bear') < 0.13 && hock('ape') < 0.13 && hock('rat') < 0.13 && hock('cat') > 0.28 && hock('tiger') > 0.26);
});

test('their skins are whole: finite, bound to bones of the rig, the far one light', () => {
  for (const breed of KINDS) {
    const [far, near] = bodies[breed],
      { rig } = canineRig({ breed });
    assert.ok(far.position.length / 9 < 1500 && near.position.length / 9 < 36000, `${breed}: ${near.position.length / 9} triangles near`);
    for (const { position, normal, skinIndex, skinWeight, aTag } of [far, near]) {
      assert.ok(position.every(Number.isFinite) && normal.every(Number.isFinite) && aTag.every(Number.isFinite), breed);
      for (let v = 0; v < skinIndex.length; v += 4) {
        assert.ok(skinIndex[v] < rig.bones.length);
        const sum = skinWeight[v] + skinWeight[v + 1] + skinWeight[v + 2] + skinWeight[v + 3];
        assert.ok(Math.abs(sum - 255) <= 2, `${breed}: weights sum to one`);
      }
    }
  }
});

const actorOf = (breed, seed = 0.3) => {
  const { rig, group } = buildCanineAtOnce({ breed }, null);
  return { rig, group, pose: 'idle', seed, x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0 };
};
const flat = () => 0;

test('a planted paw stays where it was put, at a walk, a trot and a run', () => {
  for (const breed of KINDS)
    for (const u of [0.35, 0.95, 2.2]) {
      const a = actorOf(breed),
        dt = 1 / 60,
        v = u * Math.sqrt(9.81 * a.rig.leg),
        foot = a.group.position.clone();
      let planted = 0,
        lifted = 0;
      const last = [null, null, null, null];
      for (let t = 0; t < 3; t += dt) {
        a.z += v * dt;
        a.group.position.z = a.z;
        caninePose(a, dt, t, null, flat);
        a.group.updateMatrixWorld(true);
        if (t < 1) continue;
        LEGS.forEach((bone, k) => {
          const leg = a.rig.legs[k];
          if (leg.air) {
            last[k] = null;
            lifted++;
            return;
          }
          planted++;
          // the ball of the foot over its place on the ground, but for the roll over its heel as it comes down and onto the toes as it leaves
          foot.setFromMatrixPosition(a.rig.bones[bone + 3].matrixWorld);
          if (last[k] !== null && leg.stance > 0.33 && !leg.heel)
            assert.ok(Math.abs(foot.z - last[k]) < 0.06 * v * dt + 0.004, `${breed} at ${u}: foot ${k} slid ${foot.z - last[k]}`);
          last[k] = foot.z;
        });
      }
      const duty = planted / (planted + lifted);
      assert.ok(
        u < 0.5 ? duty > 0.6 : u > 2 ? duty < 0.5 : duty > 0.4 && duty < 0.7,
        `${breed} at ${u}: on the ground ${duty.toFixed(2)} of the stride`,
      );
    }
});

test('sitting, the rump comes to the ground and the shoulders stay over the forefeet; lying, the belly does', () => {
  for (const breed of KINDS) {
    const a = actorOf(breed),
      v = a.group.position.clone(),
      at = bone => v.setFromMatrixPosition(a.rig.bones[bone].matrixWorld);
    const settle = pose => {
      a.pose = pose;
      for (let t = 0; t < 4; t += 1 / 30) caninePose(a, 1 / 30, t, null, flat);
      a.group.updateMatrixWorld(true);
    };
    const stood = a.rig.joints[LEGS[2]][1];
    settle('sit');
    assert.ok(at(LEGS[2]).y < stood * (breed === 'rat' ? 0.9 : 0.55), `${breed}: the hips come down`);
    assert.ok(at(LEGS[0]).y > at(LEGS[2]).y + 0.1 * a.rig.leg, `${breed}: the shoulders stand over them`);
    for (const bone of LEGS) assert.ok(at(bone + 3).y > -0.02 && at(bone + 2).y > -0.03, `${breed}: no foot in the ground`);
    settle('kneel');
    assert.ok(at(LEGS[2]).y < stood * 0.92);
    for (const pose of ['prowl', 'guard', 'cower', 'supine', 'dead']) settle(pose);
    assert.ok(
      a.rig.bones.every(b => b.quaternion.toArray().every(Number.isFinite) && b.position.toArray().every(Number.isFinite)),
      `${breed} finite`,
    );
  }
});

test('each has a round of habits of its own, and no two are in step', () => {
  for (const kin of ['cat', 'bear', 'rat']) {
    const seen = new Set();
    let together = 0,
      n = 0;
    for (let t = 0; t < 400; t += 0.5) {
      const one = beastHabit(kin, 0.2, t, true).kind,
        other = beastHabit(kin, 0.71, t, true).kind;
      if (one) seen.add(one);
      if (one && one === other) together++;
      n++;
    }
    assert.ok(seen.size >= 4, `${kin}: ${[...seen]}`);
    assert.ok(together / n < 0.3, `${kin} in step`);
  }
});

test("an ape's arms are longer than its legs, and its hands do what is asked of them", () => {
  const { rig } = canineRig({ breed: 'ape' }),
    long = leg => rig.legs[leg].len.reduce((a, b) => a + b, 0);
  assert.ok(long(0) > 1.05 * (long(2) - rig.legs[2].len[3]));
  const { group, rig: Q } = buildCanineAtOnce({ breed: 'ape' }),
    ape = { rig: Q, group, seed: 0.3, pose: 'idle', x: 0, y: 0, z: 0, yaw: 0, fixY: null },
    asked = gesture => {
      ape.gesture = { prone: 0, raise: 0, beckon: 0, roar: 0, climb: 0, turn: 0, ...gesture };
      ape.hs = null;
      for (let t = 0; t < 3; t += 1 / 30) caninePose(ape, 1 / 30, t, null, () => 0, { x: 0, z: 9 });
      group.updateMatrixWorld(true);
      return bone => Q.bones[bone].matrixWorld.elements.slice(12, 15).map(v => v / WITHERS);
    };
  const stands = asked({}),
    hand = LEGS[1] + 2;
  assert.ok(stands(hand)[1] < 0.2 && stands(BONE.head)[1] > 0.8);
  assert.ok(asked({ beckon: 1 })(hand)[1] > 0.5, 'beckoning, its hand is up before it');
  const lies = asked({ prone: 1 });
  assert.ok(lies(BONE.chest)[1] < 0.5 && lies(LEGS[2] + 2)[2] < lies(LEGS[2])[2] - 0.3, 'on its belly, its feet behind it');
});

test('a beast on paws has a skin of shares, which beasts of many colours wear: its feet and its breast turn white before its back', () => {
  for (const breed of ['cat', 'tiger', 'bear', 'streetDog']) {
    const { position, color, aTag, aRest } = canineBodies({ breed, c1: 'shared' })[1],
      soon = [[], []];
    assert.equal(aRest.length, (position.length / 3) * 4, breed);
    for (let v = 0; v < aTag.length; v++) {
      if (!isHair(aTag[v])) continue;
      const [y, z] = [position[v * 3 + 1] / WITHERS, position[v * 3 + 2] / WITHERS];
      if (y < 0.15) soon[0].push(color[v * 3 + 2]);
      else if (y > 0.9 && Math.abs(z) < 0.2) soon[1].push(color[v * 3 + 2]);
    }
    const [feet, back] = soon.map(list => list.reduce((a, b) => a + b, 0) / list.length);
    assert.ok(feet > back + 60, `${breed}: ${feet} at its feet, ${back} on its back`);
  }
});
