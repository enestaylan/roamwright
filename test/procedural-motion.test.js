import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { stepRig } from 'roamwright/motion/animals/quadruped.js';
import { makeRig, LEGS } from 'roamwright/motion/animals/quadruped-rig.js';
import { sampleSurface } from 'roamwright/geometry/shapes/sampled-surface.js';
import { erodeHeightfield } from 'roamwright/geometry/land/erosion.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

test('four planted feet and their joint rotations follow fixed turns, slopes and a teleport', () => {
  const joints = Array.from({ length: 30 }, () => [0, 1, 0]);
  const feet = [];
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.24 : -0.24,
      z = i < 2 ? 0.55 : -0.55;
    joints[i < 2 ? 2 : 1] = [0, 1.08, z];
    for (let j = 0; j < 4; j++) joints[LEGS[i] + j] = [x, 1.04 - j * 0.27, z + (j % 2 ? 0.06 : 0)];
    feet.push([x, 0, z + 0.04]);
  }
  const habits = { glide: 0.04, heel4: 0.3, fold4: 0.4, sink: 0.12, heel3: 0.15, fold3: 0.35, thigh: 0.7 };
  const gaits = [
    { name: 'walk', falls: [0.25, 0.75, 0, 0.5], keys: [[0.1, 0.7, [0.72, 0.68], [-0.02, -0.03], [0.1, 0.09], [0.9, 0.5], 0.05]] },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.4, 1.2, [0.55, 0.52], [0.04, 0.04], [0.15, 0.13], [1.2, 0.8], 0.08],
        [2, 1.9, [0.48, 0.46], [0.12, 0.12], [0.25, 0.22], [1.4, 1], 0.15],
      ],
    },
  ];
  const rig = makeRig(joints, feet, { fore: habits, hind: { ...habits, paired: true }, crouch: 0.08, gaits, phase: 0.25 });
  rig.ph = 0.25;
  const hash = createHash('sha256');
  const ground = (x, z) => x * 0.05 + z * 0.025;
  for (let i = 0; i < 100; i++) {
    const x = i < 70 ? i * 0.008 : 20,
      z = i < 70 ? i * 0.028 : 2;
    stepRig(rig, { x, y: ground(x, z), z, s: 1, yaw: i * 0.004, ground }, 1 / 60);
    for (const bone of rig.bones) {
      for (const v of [...bone.position.toArray(), ...bone.quaternion.toArray()]) {
        assert.ok(Number.isFinite(v));
        hash.update(v.toFixed(7) + ',');
      }
    }
  }
  assert.equal(hash.digest('hex'), '47ad62ccdfc2c941be6c65559a9d79fc17b9ac4500c08de667a3cc02cb659365');
});

test('parametric normals, winding, two-sided faces and interpolated colors match the vertex stream', () => {
  const hash = createHash('sha256');
  const gb = {
    raw(...args) {
      hash.update(JSON.stringify(args));
    },
  };
  for (const flip of [false, true])
    for (const blend of [false, true])
      for (const back of [false, true, [1, 0, 0]]) {
        sampleSurface(
          gb,
          4,
          3,
          (u, v) => [u, u * v, v],
          (u, v) => [u, v, 0.25],
          { flip, blend, back },
        );
      }
  assert.equal(hash.digest('hex'), 'dd099c53cb55a488bb94810989d893e5455ef4551e6ac9dfb5a6e6276725cbd3');
});

test('droplets reproduce the height bytes and leave protected cells untouched', () => {
  const width = 25;
  const height = Float32Array.from({ length: width * width }, (_, i) => 0.7 * (i % width) + 0.5 * Math.floor(i / width));
  const mask = Float32Array.from(height, (_, i) => (i % width < 4 ? 0 : 1));
  const initial = height.slice();
  erodeHeightfield(height, width, mask, mulberry32(27811), {
    drops: 1500,
    lifetime: 20,
    inertia: 0.08,
    capacityFactor: 0.13,
    minCapacity: 0.004,
    erosionRate: 0.4,
    depositRate: 0.28,
    evaporation: 0.025,
    gravity: 0.45,
    radius: 2.2,
    maxChange: 8,
  });
  for (let i = 0; i < height.length; i++) if (!mask[i]) assert.equal(height[i], initial[i]);
  assert.equal(
    createHash('sha256').update(new Uint8Array(height.buffer)).digest('hex'),
    'ad9ed293cb04a65fdcd87ad6834df535721d27491f845d28c748af752742bd94',
  );
});
