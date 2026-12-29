// The fans in which setts are laid: what a land says of them reaches its ground, and what it leaves out is as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SETT_FANS, cityUniforms, settFans } from '../rendering/towns/city-material.js';

test('four rows of fans go to the ground as three vectors each, and one that is told changes only what it names', () => {
  const usual = settFans(),
    told = settFans([{}, { panel: 2.2, wide: 1 }]);
  assert.equal(usual.length, 12);
  for (let row = 0; row < 4; row++) {
    const [shape, stone, panels] = usual.slice(row * 3);
    assert.deepEqual(shape.toArray(), [SETT_FANS.wide / 2, SETT_FANS.sett, SETT_FANS.joint / 2, SETT_FANS.low]);
    assert.deepEqual(stone.toArray(), [SETT_FANS.dark, SETT_FANS.relief, SETT_FANS.spread, SETT_FANS.hues]);
    assert.equal(panels.x, 0, 'no bands between them unless told');
  }
  assert.equal(told[5].x, 2.2);
  assert.deepEqual(told[3].toArray(), [0.5, ...usual[3].toArray().slice(1)]);
  told.forEach((vector, i) => i === 3 || i === 5 || assert.deepEqual(vector.toArray(), usual[i].toArray()));
  assert.deepEqual(cityUniforms({ fans: [{ joint: 0.01 }] }).uSettFans.value[0].z, 0.005);
});
