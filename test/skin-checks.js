// What the tests of the animals' bodies ask of a skin, and a figure walked for some seconds.
import assert from 'node:assert/strict';
import { horsePose } from '../motion/animals/animal-bearing.js';

export const maxOf = array => array.reduce((m, v) => (v > m ? v : m), -Infinity);

// A skin's arrays are whole: finite positions, normals and tags; three of each per vertex; bones in the rig; weights that sum to one.
export function assertSkin(parts, bones, label) {
  const count = parts.position.length / 3;
  assert.ok(count > 0 && Number.isInteger(count), `${label}: vertices`);
  assert.ok(parts.position.every(Number.isFinite), `${label}: finite positions`);
  assert.equal(parts.normal.length, count * 3, `${label}: normals`);
  assert.equal(parts.color.length, count * 3, `${label}: colours`);
  assert.equal(parts.aTag.length, count, `${label}: tags`);
  assert.ok(parts.aTag.every(Number.isFinite), `${label}: finite tags`);
  assert.equal(parts.skinIndex.length, count * 4, `${label}: bone indices`);
  assert.equal(parts.skinWeight.length, count * 4, `${label}: bone weights`);
  assert.ok(maxOf(parts.skinIndex) < bones, `${label}: bones in the rig`);
  for (let v = 0; v < count; v++) {
    const w = parts.skinWeight;
    // weights are stored as normalized bytes, so their sum is 255 give or take a rounding
    assert.ok(Math.abs(w[v * 4] + w[v * 4 + 1] + w[v * 4 + 2] + w[v * 4 + 3] - 255) <= 2, `${label}: weights sum to one`);
  }
}

export function assertGeometry(geo, bones, label) {
  const position = geo.attributes.position;
  assert.ok(position.count > 0, `${label}: vertices`);
  assert.ok(position.array.every(Number.isFinite), `${label}: finite positions`);
  if (geo.index) assert.ok(maxOf(geo.index.array) < position.count, `${label}: indices in range`);
  if (geo.attributes.skinIndex) assert.ok(maxOf(geo.attributes.skinIndex.array) < bones, `${label}: bones in the rig`);
}

export const pose = (figure, seconds, speed, step = horsePose) => {
  for (let t = 0; t < seconds; t += 1 / 30) step(figure, 1 / 30, 40 + t, speed);
};
