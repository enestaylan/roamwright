import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cattleJoints } from '../geometry/animals/cattle-body.js';
import { CATTLE_BUILDS, cattleBuild } from '../geometry/animals/cattle-breeds.js';
import { KINDS } from '../geometry/animals/cattle-kinds.js';
import { cattleLandmarks } from '../geometry/animals/cattle-landmarks.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { CATTLE_HABITS } from '../motion/animals/cattle-habits.js';
import { HORSE_LIE_SECONDS, HORSE_RISE_SECONDS } from '../motion/animals/horse-action.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { buildCattle } from '../rendering/animals/animal-cattle-figure.js';
import { stockHerd } from '../rendering/animals/crowd-herd.js';

const NOTHING = {},
  FRAME = 1 / 30,
  far = new Map(),
  figure = build => {
    if (!far.has(build)) far.set(build, buildCattle(build, [0, 0], NOTHING));
    return far.get(build);
  },
  // the soles' heights above the ground, metres, in the order fore left, fore right, hind left, hind right
  soles = H => {
    H.mesh.updateMatrixWorld(true);
    return H.rig.legs.map(leg => {
      const j = H.rig.joints[leg.bone + 3];
      return H.rig.bones[leg.bone + 3].localToWorld(new THREE.Vector3(leg.fx - j[0], -j[1], leg.fz - j[2])).y;
    });
  },
  worldOf = (H, bone, point) => {
    H.mesh.updateMatrixWorld(true);
    const j = H.rig.joints[bone];
    return H.rig.bones[bone].localToWorld(new THREE.Vector3(point[0] - j[0], point[1] - j[1], point[2] - j[2]));
  },
  settle = (H, seconds, options = {}) => {
    H.graze = options.graze ?? 0;
    H.rig.seed = 3;
    for (let t = 0; t < seconds; t += FRAME) horsePose(H, FRAME, 20 + t, 0);
  };

test('each kind stands at its measured height, on legs of its own length', () => {
  for (const build of Object.keys(CATTLE_BUILDS)) {
    const p = cattleBuild(build, NOTHING),
      { near } = figure(build);
    near.computeBoundingBox();
    const { min, max } = near.boundingBox,
      withers = KINDS[p.kind].metres * p.size;
    assert.ok(Math.abs(min.y) < 0.03 * withers, `${build} stands on the ground (${min.y})`);
    assert.ok(
      max.y > 0.98 * withers && max.y < (p.horn?.tines ? 2 : 1.6) * withers,
      `${build}: ${max.y} m to the top of it, ${withers} m at the withers`,
    );
    assert.ok(Math.abs(max.x + min.x) < 0.12 * withers, `${build} is the same on both sides`);
  }
});

test('a build long in the leg has a shallower body at the same height', () => {
  const plain = cattleBuild('ox', NOTHING),
    tall = cattleBuild({ like: 'ox', leg: 1.12 }, NOTHING),
    a = cattleLandmarks(plain),
    b = cattleLandmarks(tall),
    depth = A => A.kind.trunk[8][1] - A.kind.trunk[8][2];
  assert.ok(Math.abs(b.elbow[0] / a.elbow[0] - 1.12) < 1e-9);
  assert.ok(depth(b) < depth(a) * 0.95 && Math.abs(b.kind.trunk[8][1] - a.kind.trunk[8][1]) < 0.01);
});

test('grazing brings the lips to the grass with all four feet down', () => {
  for (const build of Object.keys(CATTLE_BUILDS)) {
    const H = figure(build),
      { muzzle, height } = cattleJoints(cattleBuild(build, NOTHING));
    settle(H, 4, { graze: 1 });
    const lips = worldOf(H, BONE.head, muzzle).y / height;
    assert.ok(lips > -0.02 && lips < 0.13, `${build}: the lips ${lips.toFixed(3)} of its height over the ground`);
    assert.ok(
      soles(H).every(y => Math.abs(y) < 0.03 * height),
      `${build}: ${soles(H).map(y => y.toFixed(3))}`,
    );
    settle(H, 4);
    assert.ok(worldOf(H, BONE.head, muzzle).y / height > 0.3, `${build} looks up again`);
  }
});

test('a walk lands hind left, fore left, hind right, fore right; a camel at speed swings the two legs of a side together', () => {
  for (const [kind, { gaits }] of Object.entries(CATTLE_HABITS)) {
    const landing = gaits[0].falls.map((at, foot) => [at, foot]).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(
      landing.map(([, foot]) => foot),
      [2, 0, 3, 1],
      kind,
    );
  }
  const [foreLeft, foreRight, hindLeft, hindRight] = CATTLE_HABITS.camel.gaits.at(-1).falls;
  assert.ok(Math.abs(foreLeft - hindLeft) < 0.05 && Math.abs(foreRight - hindRight) < 0.05 && Math.abs(foreLeft - foreRight) === 0.5);
  const [a, b, c, d] = CATTLE_HABITS.cattle.gaits.find(({ name }) => name === 'trot').falls;
  assert.ok(a === d && b === c && a !== b, 'a cow trots on its diagonals');
});

test('one that lies down folds its forelegs first and gets up hind legs first', () => {
  const H = figure('cow'),
    leg = H.rig.leg,
    act = (kind, time) => {
      horsePose(H, FRAME, 60 + time, 0, null, null, { kind, time });
      H.mesh.updateMatrixWorld(true);
      const y = bone => H.rig.bones[bone].getWorldPosition(new THREE.Vector3()).y;
      return [y(BONE.scapula) - H.rig.joints[BONE.scapula][1], y(H.rig.legs[2].bone) - H.rig.joints[H.rig.legs[2].bone][1]].map(
        d => d / leg,
      );
    };
  H.graze = 0;
  let foreLower = 0,
    hindHigher = 0;
  for (let t = 0; t < HORSE_LIE_SECONDS; t += FRAME) {
    const [fore, hind] = act('lie', t);
    foreLower = Math.max(foreLower, hind - fore);
  }
  const down = act('lie', HORSE_LIE_SECONDS);
  assert.ok(down[0] < -0.35 && down[1] < -0.35, `down on its breast: ${down}`);
  for (let t = 0; t < HORSE_RISE_SECONDS; t += FRAME) {
    const [fore, hind] = act('rise', t);
    hindHigher = Math.max(hindHigher, hind - fore);
  }
  assert.ok(foreLower > 0.12, `the forehand goes down first (${foreLower})`);
  assert.ok(hindHigher > 0.12, `the quarters come up first (${hindHigher})`);
});

test('a small beast of a herd takes its lighter skins from nearer by than a great one', () => {
  const sheep = stockHerd('sheep').levels,
    bison = stockHerd('bison').levels;
  for (let i = 1; i < sheep.length; i++) assert.ok(sheep[i].from < bison[i].from && sheep[i].from > sheep[i - 1].from);
});
