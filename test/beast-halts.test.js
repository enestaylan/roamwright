import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HORSE_STAMP_SECONDS, poseHorseAction } from '../motion/animals/horse-action.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';
import { beast } from './beast-lab.js';

const FRAME = 1 / 30,
  STOPS = 2; // seconds after which it pulls up
const IDLE = { kind: 'idle', time: 0 };

// The way each part of each leg points.
const partsOf = ({ bones, legs }) =>
  legs.flatMap(({ bone }) => {
    const [a, b, c, d] = [0, 1, 2, 3].map(n => new THREE.Vector3().setFromMatrixPosition(bones[bone + n].matrixWorld));
    return [b.clone().sub(a).normalize(), c.clone().sub(b).normalize(), d.sub(c).normalize()];
  });

// The most a part of a leg turns in one frame, in degrees, once a horse at `pace` slows by `slows` metres a second squared.
function sharpestTurn(pace, slows, phase) {
  const horse = rigHorseAtOnce(null, { hex: 0x6a4a32, tack: true, build: 'horse', marked: true, detail: [0, 0] });
  Object.assign(horse.rig, { seed: 64, ph: phase });
  let z = 0,
    was = null,
    most = 0;
  for (let t = 0; t < STOPS + 2; t += FRAME) {
    const speed = Math.max(0, pace - Math.max(0, t - STOPS) * slows);
    z += speed * FRAME;
    horse.mesh.position.set(0, 0, z);
    horse.mesh.updateMatrixWorld(true);
    horsePose(horse, FRAME, t, speed, null, null, IDLE);
    horse.mesh.updateMatrixWorld(true);
    const parts = partsOf(horse.rig);
    if (t > STOPS) parts.forEach((part, i) => (most = Math.max(most, part.angleTo(was[i]))));
    was = parts;
  }
  const standing = horse.rig.legs.every(leg => !leg.air && Math.hypot(leg.x - leg.fx, leg.z - leg.fz) < 0.15 * horse.rig.leg);
  assert.ok(standing, 'it stands on four feet in their places');
  return (most * 180) / Math.PI;
}

test('no leg of a horse that pulls up is thrown to its place: a foot in the air goes on from where it is', () => {
  for (const [pace, slows] of [
    [1.5, 5],
    [3.5, 12],
    [5, 1000], // its body stops at once
    [5, 12],
  ])
    for (let i = 0; i < 6; i++) {
      const turn = sharpestTurn(pace, slows, i / 6);
      assert.ok(turn < 26, `${turn.toFixed(0)} degrees in a frame, from ${pace} m/s at phase ${i / 6}`);
    }
});

test('a horse that has only just stopped does not begin a stamp halfway', () => {
  const horse = rigHorseAtOnce(null, { hex: 0x6a4a32, tack: true, build: 'horse', marked: true, detail: [0, 0] }),
    { rig } = horse,
    halfway = HORSE_STAMP_SECONDS / 2,
    manner = () => ({ dy: 0, dz: 0, pitch: 0, roll: 0, legs: Array.from({ length: 4 }, () => ({ w: 0 })) });
  rig.seed = 0;
  rig.stood = 0;
  const early = manner(),
    later = manner();
  poseHorseAction(early, rig, IDLE, halfway, 1);
  rig.stood = 5;
  poseHorseAction(later, rig, IDLE, halfway, 1);
  assert.equal(early.legs[0].w, 0);
  assert.ok(later.legs[0].w > 0.9);
});

test('a leg is thrown nowhere as a beast sets off, breaks off its gallop or stops', () => {
  const FRAME = 1 / 30;
  for (const kind of ['horse', 'hound', 'wolf', 'bear'])
    for (const [paces, bound] of [
      [[0, 9, 0], 1.1],
      [[0, 9, 2], 1.1],
      [[2, 0, 5], 0.9],
      [[0, 3, 0], 0.8],
    ]) {
      const b = beast(kind),
        at = (leg, i) => new THREE.Vector3().setFromMatrixPosition(b.rig.bones[leg.bone + i].matrixWorld);
      let last = null,
        most = 0;
      for (let i = 0; i < 6 / FRAME; i++) {
        for (let k = 0; k < 2; k++) b.step(FRAME / 2, paces[Math.floor((i * FRAME) / 2)]);
        const ways = b.rig.legs.flatMap(leg =>
          [0, 1, 2].map(j =>
            at(leg, j + 1)
              .sub(at(leg, j))
              .normalize(),
          ),
        );
        last?.forEach((was, j) => (most = Math.max(most, was.angleTo(ways[j]))));
        last = ways;
      }
      assert.ok(
        most < bound,
        `${kind} at ${paces}: a leg's bone turns ${((most * 180) / Math.PI).toFixed(0)} degrees in a thirtieth of a second`,
      );
    }
});

test('both feet of a turn land near the animal as it sets off far from the origin', () => {
  const hound = beast('hound');
  Object.assign(hound.at, { x: 12000, z: -8000 });
  hound.step(FRAME, 0);
  const { legs, leg: length } = hound.rig;
  for (let i = 0; i < 30 && legs.filter(leg => leg.air).length !== 2; i++) hound.step(FRAME, 0, 2);
  assert.equal(legs.filter(leg => leg.air).length, 2, 'the turn used a diagonal pair');
  hound.step(FRAME, 1.3, 2);
  assert.equal(hound.rig.moving, true);
  for (const leg of legs) assert.ok(Math.hypot(leg.x - leg.fx, leg.z - leg.fz) < length, 'a turn reaches at most one leg length');
});
