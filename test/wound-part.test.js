import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { wound } from '../geometry/people/wound-part.js';

test('a wound lies on the skin with its hollow outward, as wide and high as it is told', () => {
  const into = new GB(),
    { middle } = wound(into, { at: new Matrix4().makeTranslation(0, 1.4, 0.1), wide: 0.03, high: 0.09, ragged: 0 }),
    { position, normal } = into.parts();
  assert.deepEqual(new Vector3().setFromMatrixPosition(middle.at).toArray(), [0, 1.4, 0.1]);
  const reach = axis => {
    const values = position.filter((_, i) => i % 3 === axis);
    return [Math.min(...values), Math.max(...values)];
  };
  const [[left, right], [low, high], [under, proud]] = [0, 1, 2].map(reach);
  assert.ok(right - left > 0.027 && right - left < 0.0301);
  assert.ok(high - low > 0.08 && high - low < 0.0901);
  assert.ok(under < 0.1 && proud > 0.1 && proud < 0.11);
  assert.ok(normal.every(Number.isFinite));
  let outward = 0;
  for (let i = 2; i < normal.length; i += 3) outward += normal[i];
  assert.ok(outward > 0);
});
