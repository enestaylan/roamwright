import assert from 'node:assert/strict';
import test from 'node:test';
import { waterPlane } from '../rendering/water/water-material.js';
import { waterShape } from '../rendering/water/water-shape.js';

// The area of each face of a sheet seen from above, signed: positive when the face looks up.
function faces(geometry) {
  const p = geometry.attributes.position.array,
    index = geometry.index.array,
    out = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const ux = p[b] - p[a],
      uz = p[b + 2] - p[a + 2],
      vx = p[c] - p[a],
      vz = p[c + 2] - p[a + 2];
    out.push((uz * vx - ux * vz) / 2);
  }
  return out;
}
const sum = list => list.reduce((s, v) => s + v, 0);

test('a shoreline sheet fills its outline flat, every face looking up, whichever way the outline runs', () => {
  // a sea to the north whose shore bends south into a cove: concave, so a wrong triangulation would spill over the land
  const shore = [
    [-500, 0],
    [-100, 0],
    [-40, 60],
    [0, 80],
    [40, 60],
    [100, 0],
    [500, 0],
    [500, -2000],
    [-500, -2000],
  ];
  const area = 1000 * 2000 + (30 * 60 + 70 * 40) * 2; // the sea, and the cove: trapezoids either side of its middle
  for (const outline of [shore, shore.toReversed()]) {
    const sheet = waterShape(outline),
      each = faces(sheet);
    assert.equal(sheet.attributes.normal, undefined, 'no normals: it shares the water program');
    assert.equal(each.length, outline.length - 2);
    assert.ok(
      each.every(a => a > 0),
      'every face looks up',
    );
    assert.ok(Math.abs(sum(each) - area) < 1e-6 * area, `fills the outline: ${sum(each)} against ${area}`);
    const p = sheet.attributes.position.array;
    for (let i = 1; i < p.length; i += 3) assert.equal(p[i], 0);
  }
});

test('a shoreline sheet looks up as the rectangular water plane does', () => {
  const plane = waterPlane(10, 10);
  assert.ok(faces(plane).every(a => a > 0));
});
