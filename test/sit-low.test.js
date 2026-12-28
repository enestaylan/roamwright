// Sitting low: on the bare ground the feet are beside one, on a step they stand on the step below.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Vector3 } from 'three';
import { PERSON_SKELETON, bindBody } from '../geometry/bodies/skeleton.js';
import { groundPose } from '../motion/walking/body-poses.js';

test('who sits on a step has the feet on the one below', () => {
  const feetAt = below => {
    const bones = {},
      body = bindBody(PERSON_SKELETON, name => (bones[name] ??= new Bone()));
    groundPose(body, 0, 0, below);
    // the leg as it is bent: how far under the hips the sole comes
    const { thigh, shin } = body.rig;
    const leg = body.legs[0],
      lean = body.root.rotation.x,
      one = lean + leg.thigh.rotation.x,
      two = one + leg.shin.rotation.x;
    return new Vector3(0, -thigh * Math.cos(one) - shin * Math.cos(two), 0).y;
  };
  assert.ok(Math.abs(feetAt(0) - feetAt(0.18) - 0.18) < 0.03, `${feetAt(0)}, ${feetAt(0.18)}`);
});
