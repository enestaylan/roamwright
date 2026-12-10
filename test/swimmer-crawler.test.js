import { createSwarmFlight } from '../motion/flier-swarm-flight.js';
import { mulberry32 } from '../math/random.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { fishBody, fishJoints } from '../geometry/fish-body.js';
import { scorpionBody, scorpionLayout } from '../geometry/scorpion.js';
import { butterflyShape, waspShape } from '../geometry/flier-shapes.js';
import { swimFish } from '../motion/fish-swim.js';
import { createFishFigure, createScorpionFigure } from '../rendering/swimmer-crawler.js';

const fish = {
  length: 1,
  back: 0x567062,
  belly: 0xacb491,
  fin: 0x536251,
  iris: 0x99996a,
  mouth: [0.08, -0.018, 0.32, 0.11],
  eye: [0.08, 0.036, 0.32, 0.01],
  sections: [
    [0.48, 0.001, 0.001, 0.02],
    [0.3, 0.1, 0.065, 0.012],
    [0, 0.112, 0.08, 0],
    [-0.22, 0.06, 0.06, 0],
    [-0.43, 0.004, 0.012, 0],
  ],
  fins: [
    [
      [
        [0, 0.022, -0.4],
        [0, 0.1, -0.52],
      ],
      [
        [0, 0, -0.43],
        [0, -0.1, -0.5],
      ],
    ],
  ],
};
const crawler = { length: 0.1, shell: 0x6a5134, plate: 0x7d6335, legs: 0x675237, seam: 0x453a2d };

for (const [name, build, joints] of [
  ['fish', far => fishBody(fish, far), fishJoints()],
  ['scorpion', far => scorpionBody(crawler, far), scorpionLayout(crawler).joints],
]) {
  test(name + ' skin weights stay within its skeleton at both details', () => {
    const low = build(true),
      high = build(false);
    assert.ok(high.position.length > low.position.length);
    for (const skin of [high, low]) {
      assert.ok(skin.position.every(Number.isFinite));
      assert.equal(skin.skinIndex.length, (skin.position.length / 3) * 4);
      assert.ok(skin.skinIndex.every(i => i < Object.keys(joints).length));
      for (let i = 0; i < skin.skinWeight.length; i += 4) assert.equal(skin.skinWeight[i] + skin.skinWeight[i + 1], 255);
    }
  });
}
test('a feeding turn bends the tail and opens the jaw at both details', () => {
  const f = createFishFigure(fish, new THREE.MeshBasicMaterial());
  for (let i = 0; i < 30; i++) swimFish(f.rig, 1 / 60, 0.6, 0.9, 1);
  assert.ok(f.rig.jaw.rotation.x > 0.6);
  assert.notEqual(f.rig.spine.at(-1).rotation.y, f.rig.spine[0].rotation.y);
  assert.equal(f.hi.skeleton, f.lo.skeleton);
});
test('a crawler advances alternating feet and can cock both palps and the sting', () => {
  const f = createScorpionFigure(crawler, new THREE.MeshBasicMaterial());
  for (let i = 0; i < 18; i++) f.step(1 / 60, 0.006, 1);
  assert.notEqual(f.bones.legL0.rotation.x, f.bones.legR0.rotation.x);
  assert.ok(f.bones.tail1.rotation.x > 0.2);
  assert.ok(f.bones.palpL.rotation.y * f.bones.palpR.rotation.y < 0);
});
test('four flying wings pivot independently of the narrow-waisted body', () => {
  const g = waspShape({ len: 0.019, body: [0.2, 0.2, 0.2], band: [0.6, 0.5, 0.2], wing: [0.7, 0.7, 0.7] });
  const weights = g.getAttribute('aW').array;
  assert.ok(weights.some(x => x > 0));
  assert.ok(weights.some(x => x === 0));
});

test('butterfly wings reach the requested span on both sides of the body', () => {
  const tint = [0.8, 0.72, 0.21];
  const g = butterflyShape({ span: 0.06, body: tint, wing: tint, hind: tint, band: tint });
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.max.x - g.boundingBox.min.x - 0.06) < 1e-6);
  assert.ok(g.getAttribute('aW').array.some(weight => weight > 0));
});

test('foragers rise from the same individual feeding spots when disturbed', () => {
  const anchors = [0, 0.3, 0, 0.3, 0.4, 0.2];
  const flight = createSwarmFlight({ count: 8, manner: 'forage', anchors, spread: 0.3, random: mulberry32(35) });
  const landed = new Float32Array(128),
    aloft = new Float32Array(128),
    returned = new Float32Array(128);
  flight.place(0, landed, 1);
  flight.place(1, aloft, 0);
  flight.place(3, returned, 1);
  for (let i = 0; i < 8; i++) {
    const j = 16 * i;
    assert.ok(Math.abs(landed[j + 13]) < 0.0001);
    assert.ok(aloft[j + 13] > 0.05);
    assert.equal(landed[j + 12], returned[j + 12]);
    assert.equal(landed[j + 14], returned[j + 14]);
  }
});
