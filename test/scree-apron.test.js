import assert from 'node:assert/strict';
import test from 'node:test';
import { screeApron } from '../geometry/land/scree-apron.js';

const stride = 41,
  spacing = 4;
// A cliff along x = 80 m over a slope that falls away east of it at `fall` metres in a metre.
function land(fall) {
  const heights = new Float32Array(stride * stride),
    steep = new Float32Array(stride * stride);
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      heights[j * stride + i] = i < 20 ? 60 : 30 - (i - 20) * spacing * fall;
      if (i === 20) steep[j * stride + i] = 1;
    }
  return screeApron({ heights, stride, spacing, steep });
}
const row = (apron, i) => apron[20 * stride + i];

test('stone lies thickest under the face and thins down the slope to nothing', () => {
  const apron = land(0.5);
  assert.equal(row(apron, 20), 1);
  for (let i = 21; i < 31; i++) assert.ok(row(apron, i) < row(apron, i - 1) && row(apron, i) > 0, `point ${i}`);
  assert.equal(row(apron, 40), 0);
});

test('none lies above the face, and little runs out over flat ground', () => {
  assert.equal(row(land(0.5), 19), 0);
  assert.equal(row(land(0), 21), 0);
  const steepReach = land(0.5).filter(share => share > 0).length,
    gentleReach = land(0.15).filter(share => share > 0).length;
  assert.ok(gentleReach < steepReach / 2);
});
