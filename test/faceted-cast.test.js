import assert from 'node:assert/strict';
import test from 'node:test';
import { facetedCast } from '../geometry/props/faceted-cast.js';

// the volume a closed surface holds, more than nought where its planes look out
const holds = ({ attributes: { position } }) => {
  let sum = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [position.getX(i + k), position.getY(i + k), position.getZ(i + k)]);
    sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return sum;
};

test('a mass of four even sides is a block as broad, as thick and as long as its line says, its planes looking out', () => {
  const block = facetedCast({ masses: [{ line: [[0, 0, 0, 1, 0.5], [0, 3, 0, 1, 0.5]], broad: [1, 0, 0], sides: 4, rough: 0 }] }); // prettier-ignore
  block.computeBoundingBox();
  const { min, max } = block.boundingBox;
  assert.ok(Math.abs(max.x - 1) < 1e-6 && Math.abs(min.z + 0.5) < 1e-6 && max.y === 3 && min.y === 0);
  assert.ok(Math.abs(holds(block) - 6) < 1e-5, `${holds(block)}`);
});

test('a rough mass stays closed, looks out, differs by its seed and is the same for the same seed', () => {
  const masses = [{ line: [[0, 0, 0, 0.5, 0.4], [0.4, 1, 0.2, 0.7, 0.5], [0, 2, 1, 0.3, 0.2]] }], // prettier-ignore
    [one, again, other] = [1, 1, 2].map(seed => facetedCast({ masses, seed }));
  assert.ok(holds(one) > 0.9 && holds(one) < 3.2, `${holds(one)}`);
  assert.deepEqual(one.attributes.position.array, again.attributes.position.array);
  assert.notDeepEqual(one.attributes.position.array, other.attributes.position.array);
  // each edge of a closed body is walked once either way
  const { position } = one.attributes,
    edges = new Map(),
    told = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(4)).join();
  for (let i = 0; i < position.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const key = `${told(i + k)}>${told(i + ((k + 1) % 3))}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  for (const key of edges.keys()) assert.ok(edges.has(key.split('>').reverse().join('>')), key);
});
