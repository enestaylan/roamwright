import assert from 'node:assert/strict';
import test from 'node:test';
import { STEP_BACK, stepBackOf } from '../motion/figure-acts.js';

test('a standing figure is driven back by a recoil, while one who sits, rides, kneels or lies flinches in place', () => {
  const standing = { pose: 'idle' };
  assert.equal(stepBackOf(standing, 'recoil'), STEP_BACK.recoil);
  assert.equal(stepBackOf({ pose: 'guard' }, 'flinch'), STEP_BACK.flinch);
  assert.equal(stepBackOf(standing, 'nod'), 0); // an act that drives nobody back
  for (const pose of ['sit', 'sittalk', 'kneel', 'lie', 'dead', 'prone', 'crucified', 'suspended'])
    for (const name of Object.keys(STEP_BACK)) assert.equal(stepBackOf({ pose }, name), 0, `${pose} ${name}`);
  assert.equal(stepBackOf({ pose: 'idle', mount: { y: 1.2 } }, 'recoil'), 0);
});
