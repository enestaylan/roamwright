import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { drawSection } from '../geometry/shapes/drawn-section.js';

const BAR = [0, 1].map(z => ({ at: [0, 0, z], u: [1, 0, 0], v: [0, 1, 0], wide: 0.2, high: 0.1, round: 0 }));
// Six times the space within: true only of a skin that is shut and faces outward everywhere.
function spaceIn(geometry) {
  const { position } = geometry.attributes,
    index = geometry.index.array,
    [a, b, c] = [0, 1, 2].map(() => new Vector3());
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, index[i + k]));
    sum += a.dot(b.cross(c));
  }
  return sum / 6;
}
const drawn = (path, options) => {
  const into = new GeometryBuilder();
  drawSection(into, path, { colour: [1, 1, 1], ...options });
  return into.build(false);
};

test('a bar holds as much as its section times its length, whichever way it is drawn', () => {
  assert.ok(Math.abs(spaceIn(drawn(BAR)) - 0.02) < 1e-6);
  assert.ok(Math.abs(spaceIn(drawn([...BAR].reverse())) - 0.02) < 1e-6);
});

test('rounder edges take some of it away, and a ring is shut without ends', () => {
  const round = spaceIn(drawn(BAR.map(place => ({ ...place, round: 1 }))));
  assert.ok(round < 0.0199 && round > 0.017);
  const ring = Array.from({ length: 48 }, (_, i) => {
    const [x, y] = [Math.cos((i / 48) * 2 * Math.PI), Math.sin((i / 48) * 2 * Math.PI)];
    return { at: [x, y, 0], u: [x, y, 0], v: [0, 0, 1], wide: 0.1, high: 0.1, round: 0 };
  });
  assert.ok(Math.abs(spaceIn(drawn(ring, { closed: true })) - 2 * Math.PI * 0.01) < 0.001);
});
