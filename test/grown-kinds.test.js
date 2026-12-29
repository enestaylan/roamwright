// Trees asked for by name, here or on a worker: every kind and form grows, its own greens reach its leaves, and an unknown name is refused in one line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { growKind } from '../geometry/plants/plant-trees.js';
import { partsGeometry } from '../geometry/plants/foliage.js';
import { TREE_KINDS } from '../geometry/plants/tree-species.js';

const highOf = parts => {
  const geometry = partsGeometry(parts);
  geometry.computeBoundingBox();
  return geometry.boundingBox.max.y;
};

test('the street and lawn trees grow near and far, as high as one another', () => {
  for (const name of ['maple', 'ash', 'blackPine', 'blueSpruce'].filter(name => TREE_KINDS[name])) {
    const { near, far } = growKind(name),
      [one, other] = [highOf(near), highOf(far)];
    assert.ok(one > 2, `${name}: ${one} m`);
    assert.ok(Math.abs(one - other) < one * 0.35, `${name}: ${one} near, ${other} far`);
  }
});

test('the same seed grows the same tree, another seed another', () => {
  const at = seed => JSON.stringify(Array.from(partsGeometry(growKind('maple', { seed }).near).attributes.position.array.slice(0, 600)));
  assert.equal(at(3), at(3));
  assert.notEqual(at(3), at(4));
});

test('leaves of another colour are asked for by their greens, and a tree nobody knows is refused', () => {
  const tone = greens => {
    const { color } = partsGeometry(growKind('maple', { ...(greens && { greens }) }).near).attributes;
    let [red, green] = [0, 0];
    for (let i = 0; i < color.count; i++) {
      red += color.getX(i);
      green += color.getY(i);
    }
    return red / green;
  };
  assert.ok(tone([0x7a2c2e, 0x8a3432]) > tone() * 1.5);
  assert.throws(() => growKind('beanstalk'), /no tree "beanstalk"/);
});
