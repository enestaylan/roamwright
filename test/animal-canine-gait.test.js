import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { buildCanineAtOnce } from '../rendering/animals/animal-canine-figure.js';

// Contacts in order through one stride: at a trot a dog's forepaw stays down a little longer than the hind paw it lands with (tools/beast-gaits.cjs). Upper case for forepaws, lower case for hind paws.
for (const [name, speed, contacts] of [
  ['stand', 0, ['LRlr']],
  ['walk', 0.45, ['Rlr', 'Rl', 'LRl', 'Ll', 'Llr', 'Lr', 'LRr', 'Rr']],
  ['trot', 1, ['Rl', 'R', '', 'Lr', 'L', '']],
  ['rotary gallop', 3.2, ['lr', 'l', '', 'L', 'LR', 'R', '', 'r']],
])
  test('a wolf plants its paws through a ' + name, () => {
    const { rig, group, hi } = buildCanineAtOnce({ breed: 'wolf' }, null),
      actor = { rig, group, pose: 'idle', seed: 0, x: 0, y: 0, z: 0, yaw: 0 },
      dt = 1 / 120,
      ground = () => 0,
      advance = speed * Math.sqrt(9.81 * rig.leg) * dt,
      { skinIndex, position } = hi.geometry.attributes,
      paw = new Vector3(),
      pads = rig.legs.map(leg => {
        const vertices = [];
        for (let i = 0; i < position.count; i++) if (skinIndex.getX(i) === leg.bone + 3) vertices.push(i);
        return vertices;
      });
    let t = 0;
    function step() {
      actor.z += advance;
      t += dt;
      caninePose(actor, dt, t, null, ground);
    }
    rig.ph = 0;
    for (let i = 0; i < 360; i++) step();
    // Start just after the left hind paw lands, then stop before phase wraps again.
    const seen = [];
    let previous = rig.ph,
      started = !speed;
    for (let i = 0; i < 360; i++) {
      step();
      if (rig.ph < previous) {
        if (started) break;
        started = true;
      }
      previous = rig.ph;
      if (!started) continue;
      group.updateMatrixWorld(true);
      let support = '';
      for (const [k, leg] of rig.legs.entries()) {
        const foot = leg.bone + 3;
        if (leg.hind) assert.ok(rig.bones[foot - 1].matrixWorld.elements[13] > rig.bones[foot].matrixWorld.elements[13], 'hock above paw');
        if (leg.air) continue;
        support += 'LRlr'[k];
        // The solver target alone misses a curled toe or a leg stretched past its reach.
        let lowest = Infinity;
        for (const index of pads[k]) lowest = Math.min(lowest, hi.applyBoneTransform(index, paw.fromBufferAttribute(position, index)).y);
        assert.ok(Math.abs(lowest) < 0.016 * rig.leg, 'paw ' + k + ' at ' + lowest);
      }
      if (seen.at(-1) !== support) seen.push(support);
      if (!speed && i >= 60) break;
    }
    assert.deepEqual(seen, contacts);
  });
