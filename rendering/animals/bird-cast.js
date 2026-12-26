/**
 * A walking bird cast in still poses for an instanced herd (animal-herd-cast.js), as a yard's hens are: its skin put through its bones at each
 * moment. Arithmetic only, so that a worker can cast it.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { BIRD_BONES, birdFrame } from '../../geometry/animals/bird-frame.js';
import { birdWork } from '../../geometry/animals/bird-body.js';
import { birdKind } from '../../geometry/animals/bird-breeds.js';
import { POSE, poseBird, standPose } from '../../motion/animals/bird-pose.js';
import { peckPose, settlePose, strideOf, walkPose } from '../../motion/animals/bird-gaits.js';

const REST_STEPS = 8, // poses after standing in each rest's series
  DOWN = 0.6; // the share of a peck's series in which it bends down; in the rest its bill goes to the ground

const RESTS = {
  peck: (frame, pose, k, stood, over) => {
    if (k >= DOWN) return peckPose(frame, pose, (k - DOWN) / (1 - DOWN));
    standPose(frame, stood);
    peckPose(frame, over, 0);
    const t = k / DOWN,
      ease = t * t * (3 - 2 * t);
    for (let i = 0; i < pose.length; i++) pose[i] = stood[i] + (over[i] - stood[i]) * ease;
    return pose;
  },
  settle: (frame, pose, k) => settlePose(frame, pose, k),
};

// A body's arrays with its points where the bones have them.
function skinned(body, bones) {
  const { position, normal, skinIndex, skinWeight } = body,
    count = position.length / 3,
    at = new Float32Array(position.length),
    turned = new Float32Array(position.length);
  for (let i = 0; i < count; i++) {
    const x = position[i * 3],
      y = position[i * 3 + 1],
      z = position[i * 3 + 2],
      nx = normal[i * 3],
      ny = normal[i * 3 + 1],
      nz = normal[i * 3 + 2];
    let total = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) total += skinWeight[j];
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const weight = skinWeight[j] / total,
        boneAt = skinIndex[j] * 16;
      if (!weight) continue;
      for (let c = 0; c < 3; c++) {
        at[i * 3 + c] += weight * (bones[boneAt + c] * x + bones[boneAt + 4 + c] * y + bones[boneAt + 8 + c] * z + bones[boneAt + 12 + c]);
        turned[i * 3 + c] += weight * (bones[boneAt + c] * nx + bones[boneAt + 4 + c] * ny + bones[boneAt + 8 + c] * nz);
      }
    }
    const l = Math.hypot(turned[i * 3], turned[i * 3 + 1], turned[i * 3 + 2]) || 1;
    for (let c = 0; c < 3; c++) turned[i * 3 + c] /= l;
  }
  return { at, turned };
}

/**
 * @param {{ build: string, told?: object, size?: number, look?: object, moments: number, rests: string[] }} input The kind of bird (geometry/animals/bird-breeds.js), what it is told over
 *   it (`breed`, `high`, `coat`), its size against its kind's, its own colours, the moments of its walk, and what it does at a halt: 'peck', 'settle'.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {Generator<void, object>} A herd's source: its skins (0 near, 1 middle, 2 far), and the series of their poses.
 */
export function* birdHerd({ build, told, size = 1, look, moments, rests }, options) {
  const { breed, high, coat } = told ?? {},
    row = birdKind(told || size !== 1 ? { size, ...(high && { high }), coat, ...breed, like: build } : build, options),
    frame = birdFrame(row),
    bodies = [],
    bones = new Float32Array(BIRD_BONES * 16),
    [pose, stood, over] = Array.from({ length: 3 }, () => new Float32Array(POSE.count));
  for (const detail of [2, 1, 0]) {
    const body = yield* birdWork(row, detail, look ?? undefined, { wings: 'folded' });
    bodies.push({
      body,
      color: new THREE.BufferAttribute(body.color, 3, true),
      aTag: new THREE.BufferAttribute(body.aTag, 1),
      index: new THREE.BufferAttribute(body.index, 1),
    });
  }
  const skin = k => {
    const { body, color, aTag, index } = bodies[k],
      { at, turned } = skinned(body, bones);
    return new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(at, 3))
      .setAttribute('normal', new THREE.BufferAttribute(turned, 3))
      .setAttribute('color', color)
      .setAttribute('aTag', aTag)
      .setIndex(index);
  };
  poseBird(frame, standPose(frame, pose), bones);
  return {
    skins: bodies.map((_, k) => skin(k)),
    skin,
    *frames(cast) {
      const castIn = p => {
          poseBird(frame, p, bones);
          return cast();
        },
        series = [],
        frames = [];
      for (const rest of rests) {
        const poses = [];
        for (let k = 0; k <= REST_STEPS; k++) {
          yield;
          poses.push(castIn(RESTS[rest](frame, pose, k / REST_STEPS, stood, over)));
        }
        series.push(poses);
      }
      for (let k = 0; k < moments; k++) {
        yield;
        frames.push(castIn(walkPose(frame, pose, k / moments)));
      }
      return { rests: series, walk: { frames, stride: strideOf(frame) } };
    },
  };
}
