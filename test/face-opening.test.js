import assert from 'node:assert/strict';
import test from 'node:test';
import { faceAt, faceOpening } from '../index.js';

// a cliff facing +x, leaning back one in five as it rises 60 m from x = 0
const cliff = (x, _z) => Math.min(60, Math.max(0, -x * 5));
const RIM = [0.6, 0.4, 0.3],
  BACK = [0.02, 0.02, 0.02];
// the vertices a builder is handed, nine numbers each
function laid(opening) {
  const vertices = [];
  const triangles = faceOpening({ raw: (...v) => vertices.push(v) }, cliff, opening);
  return { triangles, vertices };
}
const opening = { x: 10, z: 0, y: 30, nx: 1, nz: 0, w: 12, h: 8, tones: [RIM, BACK] };

test('faceAt finds where a level line meets a leaning face', () => {
  const [x, z] = faceAt(cliff, 10, 3, 30, { nx: 1, nz: 0 });
  assert.ok(Math.abs(x + 6) < 0.01, `the face at 30 m stands at x = -6, found ${x}`);
  assert.equal(z, 3);
  assert.equal(faceAt(cliff, 10, 3, 70, { nx: 1, nz: 0 }), null, 'a line over the top meets no face');
});

test('a point of an opening over the face’s top keeps the depth of its middle, not the far end of its search', () => {
  const { vertices } = laid({ ...opening, y: 58 });
  for (const [x, y] of vertices) assert.ok(y <= 60 || Math.abs(x - (-(58 + 8 * 0.18) / 5 + 0.6)) < 0.05, `vertex at ${x}, ${y} strays`);
});

test('an opening lies on the face a hand’s breadth out, everywhere, and faces out of it', () => {
  const { triangles, vertices } = laid(opening);
  assert.equal(vertices.length, triangles * 3);
  assert.equal(triangles, 24 + 5 * 48);
  for (const [x, y] of vertices) assert.ok(Math.abs(x - (-y / 5 + 0.6)) < 0.02, `vertex at ${x}, ${y} is off the face`);
  for (let i = 0; i < vertices.length; i += 3) {
    const [p, q, s] = vertices.slice(i, i + 3),
      cross = (q[1] - p[1]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[1] - p[1]);
    assert.ok(cross >= -1e-9, 'every triangle faces out of the face');
  }
});

test('an opening darkens from its rim to its back, and its floor turns up to the light while its crown turns away', () => {
  const { vertices } = laid(opening),
    lowest = vertices.reduce((a, b) => (b[1] < a[1] ? b : a)),
    highest = vertices.reduce((a, b) => (b[1] > a[1] ? b : a)),
    darkest = vertices.reduce((a, b) => (b[6] < a[6] ? b : a));
  assert.deepEqual(lowest.slice(6), RIM);
  assert.ok(lowest[4] > 0.5, 'the floor faces up');
  assert.ok(highest[4] < -0.5, 'the crown faces down');
  assert.deepEqual(darkest.slice(6), BACK);
  assert.ok(darkest[1] > opening.y, 'the back lies above the middle, so the floor’s band is the broadest');
  assert.ok(highest[1] - darkest[1] < darkest[1] - lowest[1], 'the crown is a thinner band than the floor');
});
