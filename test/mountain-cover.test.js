import assert from 'node:assert/strict';
import test from 'node:test';
import { createMountainCover } from '../geometry/land/mountain-cover.js';

const stride = 41,
  spacing = 8,
  middle = 20 * stride + 20;
// a sheet whose ground stands `height(x, z)` metres high, x and z in metres from its middle point
const sheet = height => ({
  stride,
  spacing,
  heights: Float32Array.from({ length: stride * stride }, (_, k) =>
    height(((k % stride) - 20) * spacing, (Math.floor(k / stride) - 20) * spacing),
  ),
});
const cover = createMountainCover();

test('broken rock lies on the slope under a face, and not on the face or a long even hill', () => {
  // rises to the east at 0.6, and from 20 m on as a wall
  const under = sheet(x => 0.6 * x + 2.5 * Math.max(0, x - 20));
  assert.ok(cover(under, middle, 0.6, 0).scree > 0.9);
  assert.equal(cover(under, middle + 6, 3.1, 0).scree, 0);
  assert.equal(
    cover(
      sheet(x => 0.5 * x),
      middle,
      0.5,
      0,
    ).scree,
    0,
  );
});

test('a gully gathers and a ridge is swept', () => {
  const gully = cover(
    sheet((x, z) => 0.6 * x + 0.6 * Math.abs(z)),
    middle,
    0.6,
    0,
  );
  assert.ok(gully.hollow > 0.9 && gully.scree > 0.9);
  const ridge = cover(
    sheet((x, z) => 0.6 * x - 0.6 * Math.abs(z)),
    middle,
    0.6,
    0,
  );
  assert.ok(ridge.hollow < -0.9);
  assert.ok(ridge.scree < 0.1);
});

test('a ledge and the foot of a face gather, and an even slope does not', () => {
  // a face of 2.4, broken by a ledge 20 m wide at the middle
  const ledge = cover(
    sheet(x => 2.4 * (Math.max(0, x - 8) + Math.min(0, x + 24)) + 0.3 * x),
    middle,
    0.3,
    0,
  );
  assert.ok(ledge.hollow > 0.5);
  const even = cover(
    sheet(x => 1.4 * x),
    middle,
    1.4,
    0,
  );
  assert.equal(even.hollow, 0);
});

test('flat ground and the edge of a sheet answer with numbers', () => {
  assert.deepEqual(
    {
      ...cover(
        sheet(() => 12),
        middle,
        0,
        0,
      ),
    },
    { scree: 0, hollow: 0 },
  );
  const corner = cover(
    sheet((x, z) => x + z),
    0,
    1,
    1,
  );
  assert.ok(Number.isFinite(corner.scree) && Number.isFinite(corner.hollow));
});
