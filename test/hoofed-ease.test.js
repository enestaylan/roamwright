import assert from 'node:assert/strict';
import test from 'node:test';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { canineHabit } from '../motion/animals/canine-habits.js';
import { hoofedEase, windedBy } from '../motion/animals/hoofed-ease.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { visitSkinnedVertices } from '../motion/bodies/skin-vertices.js';
import { buildCanineAtOnce } from '../rendering/animals/animal-canine-figure.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';

const SEEDS = [3, 27.4, 71.9]; // chosen at random once, and kept

test('a beast at rest turns both ears to a sound, shivers and slaps at a fly, and never jumps from one to the next', () => {
  for (const seed of SEEDS) {
    const seen = { ears: 0, head: 0, shiver: 0, slap: 0, stamp: 0 };
    let was = null;
    for (let t = 0; t < 600; t += 1 / 60) {
      const now = { ...hoofedEase(seed, t, 1, 0) };
      for (const key of Object.keys(seen)) {
        seen[key] = Math.max(seen[key], Math.abs(now[key]));
        if (was && key !== 'shiver') assert.ok(Math.abs(now[key] - was[key]) < 0.32, `${key} at ${t}`);
      }
      assert.equal(now.jaw + now.tug, 0, 'it chews nothing with its head up');
      was = now;
    }
    for (const [key, most] of Object.entries({ ears: 0.5, head: 0.4, shiver: 0.5, slap: 0.9, stamp: 0.9 })) assert.ok(seen[key] > most, `${key} ${seen[key]}`);
  }
  const going = hoofedEase(3, 100, 0, 0);
  assert.equal(Math.abs(going.ears) + Math.abs(going.head) + going.slap + Math.abs(going.shiver), 0, 'one that goes does none of it');
}); // prettier-ignore

test('grazing, it tears off mouthfuls and chews them by turns', () => {
  let tug = 0,
    grind = 0;
  for (let t = 0; t < 60; t += 1 / 30) {
    const ease = hoofedEase(27.4, t, 1, 1);
    tug = Math.max(tug, ease.tug);
    grind = Math.max(grind, Math.abs(ease.grind));
    assert.ok(ease.jaw >= 0 && ease.jaw <= 1);
  }
  assert.ok(tug > 0.9 && grind > 0.9);
});

test('a gallop winds it and rest gives it its wind back', () => {
  let wind = 0;
  for (let i = 0; i < 600; i++) wind = windedBy(wind, 1, 1 / 60);
  assert.equal(wind, 1);
  for (let i = 0; i < 600; i++) wind = windedBy(wind, 0, 1 / 60);
  assert.ok(wind > 0.3 && wind < 0.8, 'ten seconds on it still blows');
  for (let i = 0; i < 1200; i++) wind = windedBy(wind, 0, 1 / 60);
  assert.equal(wind, 0);
});

const posed = (H, seconds, speed) => {
  let z = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    H.mesh.position.set(0, 0, (z += speed / 60));
    H.mesh.updateMatrixWorld(true);
    horsePose(H, 1 / 60, t, speed);
  }
  H.mesh.updateMatrixWorld(true);
  return z;
};

// the lowest point of its head's hide
function muzzle({ mesh, near }) {
  const { skinIndex, skinWeight } = near.attributes;
  let low = Infinity;
  visitSkinnedVertices(mesh, near, (i, x, y) => {
    let head = 0;
    for (let k = 0; k < 4; k++) if ([BONE.head, BONE.jaw].includes(skinIndex.getComponent(i, k))) head += skinWeight.getComponent(i, k);
    if (head > 0.6) low = Math.min(low, y);
  });
  return low;
}

test('a horse in harness leans into its collar', () => {
  for (const phase of [0, 0.25, 0.6]) {
    const [free, drawing] = [{}, { pull: 1 }].map(way => {
      const H = Object.assign(
        rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build: 'draughtHorse', marked: false, detail: [0, 0] }),
        way,
      );
      H.rig.seed = 3;
      H.rig.ph = phase; // where in its step it sets out, which a rig otherwise draws at random
      posed(H, 4, 1.2);
      return H;
    });
    assert.ok(muzzle(drawing) < muzzle(free) - 0.1 * free.rig.leg, 'its head is lower');
    assert.ok(drawing.rig.pitch > free.rig.pitch + 0.03, 'its weight is on its forehand');
  }
});

test('a mane lies on a lowered neck: next to none of it is under the hide', () => {
  const H = rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build: 'horse', marked: false, detail: [2, 2] }),
    { position, skinIndex, skinWeight } = H.near.attributes,
    share = (i, from, to) => [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex.getComponent(i, k) >= from && skinIndex.getComponent(i, k) <= to ? skinWeight.getComponent(i, k) : 0), 0),
    hair = [],
    hide = [],
    at = new Float32Array(position.count * 6);
  for (let i = 0; i < position.count; i++)
    if (share(i, BONE.mane, BONE.mane + 4) > 0.5) hair.push(i);
    else if (i < 13900 * 3 && share(i, BONE.chest, BONE.head) + share(i, BONE.neck3, BONE.neck3) > 0.3) hide.push(i);
  H.rig.seed = 3;
  H.rig.ph = 0;
  H.graze = 1;
  posed(H, 5, 0);
  visitSkinnedVertices(H.mesh, H.near, (i, x, y, z, nx, ny, nz) => at.set([x, y, z, nx, ny, nz], i * 6));
  let under = 0,
    tried = 0;
  for (let h = 0; h < hair.length; h += 61, tried++) {
    const p = hair[h] * 6;
    let best = Infinity,
      depth = 0;
    for (const i of hide) {
      const o = i * 6,
        [x, y, z] = [at[p] - at[o], at[p + 1] - at[o + 1], at[p + 2] - at[o + 2]],
        far = x * x + y * y + z * z;
      if (far < best) {
        best = far;
        depth = x * at[o + 3] + y * at[o + 4] + z * at[o + 5];
      }
    }
    if (depth < -0.002) under++;
  }
  assert.ok(tried > 100 && under / tried < 0.05, `${under} of ${tried}`);
}); // prettier-ignore

test('a dog at its ease sits down and scratches its neck with one hind foot, the other three on the ground', () => {
  const { rig, group } = buildCanineAtOnce({ breed: 'hound' }, null),
    seed = 0.37,
    dog = { rig, group, pose: 'idle', seed, x: 0, y: 0, z: 0, yaw: 0, fixY: null };
  rig.breed = { ...rig.breed, ease: 1 };
  rig.ph = 0;
  let from = 0;
  while (canineHabit(seed, from + 3, true).kind !== 'scratch') from += 0.25;
  const foot = k => rig.bones[rig.legs[k].bone + 3].matrixWorld.elements;
  let top = 0;
  for (let t = from; t < from + 6; t += 1 / 60) {
    caninePose(dog, 1 / 60, t, null, () => 0);
    group.updateMatrixWorld(true);
    const { side, lift } = canineHabit(seed, t, true),
      up = side > 0 ? 3 : 2;
    if (lift < 1) continue;
    top = Math.max(top, foot(up)[13]);
    assert.ok(side * foot(up)[12] > 0.2 * rig.leg, 'outside its own ribs');
    for (const k of [0, 1, up === 3 ? 2 : 3]) assert.ok(foot(k)[13] < 0.15 * rig.leg, `foot ${k} is down`);
  }
  assert.ok(top > 0.8 * rig.leg, `${top}`);
});
