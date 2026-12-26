import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSnowDrift, iceBody } from '../geometry/stones/ice-block.js';
import { buildIceBlock, buildIceFoot } from '../geometry/land/ice-shards.js';
import { mulberry32 } from '../math/numbers/random.js';

function keeper() {
  const points = [];
  return { points, raw: (...at) => points.push(at) };
}
const HOME = { x: 0, z: 0 };

test('a block of ice is closed, stands on nought, and a crumb of it is far lighter than a block as large as a house', () => {
  for (const size of [0.3, 2, 8])
    for (const lot of [0, 0.4, 0.99]) {
      const { position } = iceBody(size, lot);
      let volume = 0,
        low = Infinity;
      for (let i = 0; i < position.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = position.subarray(i, i + 9);
        volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
        low = Math.min(low, ay, by, cy);
      }
      assert.ok(volume > 0.3 && volume < 1.05, `it holds ${volume} of its box`);
      assert.ok(Math.abs(low) < 0.06, `its foot lies at ${low}`);
    }
  assert.ok(iceBody(0.3, 0).position.length * 2 < iceBody(8, 0).position.length);
});

test('snow lies on what faces up and nowhere else, and one seed lays one block', () => {
  const lay = () => {
      const builder = keeper();
      buildIceBlock(builder, HOME, mulberry32(4), { x: 1, y: 2, z: 3, width: 2, height: 1.5, depth: 1, tone: [0.3, 0.4, 0] });
      return builder.points;
    },
    points = lay();
  assert.deepEqual(points, lay());
  for (const [, , , , up, , white, dirt] of points) {
    if (up > 0.9) assert.ok(white > 0.99 && dirt < 0.1);
    if (up < 0.4) assert.ok(Math.abs(white - 0.3) < 1e-9);
  }
});

test('what lies at the foot follows the ground, faces up, and keeps off what is to stay clear', () => {
  const ground = (x, z) => 0.2 * x - 0.1 * z,
    drift = keeper();
  buildSnowDrift(drift, HOME, ground, { x: 3, z: 1, wide: 1, long: 3, high: 0.5, lee: 0.7 });
  for (const [x, y, z, , up] of drift.points) {
    assert.ok(y > ground(x, z) - 0.08 && y < ground(x, z) + 0.51);
    assert.ok(up > 0.3);
  }
  for (let i = 0; i < drift.points.length; i += 3) {
    const [a, b, c] = drift.points.slice(i, i + 3);
    assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > -1e-9, 'seen from above');
  }
  const open = keeper();
  buildIceFoot(open, HOME, ground, { x: 0, z: 0, size: 4, tone: [0.5, 0, 0] }, { clearAt: () => true });
  assert.equal(open.points.length, 0);
});
