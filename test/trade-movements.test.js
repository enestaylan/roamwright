// People at work with their hands: each movement keeps the body whole and goes on, and a row of people may do it once it is told.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindBody, jointsOf, skeletonOf } from '../geometry/bodies/skeleton.js';
import * as THREE from 'three';
import { TRADE_MOVEMENTS, tellTrades } from '../motion/people/trade-movements.js';
import { planPeople } from '../motion/towns/people-rows.js';
import { createKindList } from '../runtime/kinds/kinds.js';

function figure() {
  const skeleton = skeletonOf({}),
    bones = {};
  for (const { name, on, at } of jointsOf(skeleton)) {
    bones[name] = new THREE.Group();
    bones[name].position.set(...at);
    if (on) bones[on].add(bones[name]);
  }
  return bindBody(skeleton, bones);
}

test('each moves the right arm as time goes on, and is finite', () => {
  for (const [name, { pose, title }] of Object.entries(TRADE_MOVEMENTS)) {
    const body = figure(),
      seen = new Set();
    for (let t = 0; t < 4; t += 0.13) {
      pose(body, { t, own: 0.3, rest: 0, shift: 0 });
      const { x } = body.right.upper.rotation;
      assert.ok(Number.isFinite(x) && Math.abs(x) < 2, name);
      seen.add(x.toFixed(2));
    }
    assert.ok(title && seen.size > 5, `${name} moves`);
  }
});

test('a row may do it once the world is told, and a file keeps its gaps', () => {
  const kinds = createKindList(),
    random = () => 0.5,
    rows = [{ x: 0, z: 0, does: 'caulk' }];
  assert.throws(() => planPeople({ rows, random, kinds }), /does/);
  tellTrades({ kinds });
  assert.equal(planPeople({ rows, random, kinds }).people[0].list[0].role, 'caulk');
  const file = [0, 0.25, 0.5].map(phase => ({ x: 0, z: 0, walk: [[20, 0], [20, 4]], round: true, phase })), // prettier-ignore
    walkers = planPeople({ rows: file, random, kinds }).people.map(({ list }) => list[0]);
  assert.ok(Math.abs(walkers[1].ph - walkers[0].ph - walkers[0].T / 4) < 1e-9 && walkers[0].legs.length === 3);
});
