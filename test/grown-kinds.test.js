// Trees asked for by name, here or on a worker: every kind and form grows, its own greens reach its leaves, and an unknown name is refused in one line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { growKind } from '../geometry/plants/plant-trees.js';
import { partsGeometry } from '../geometry/plants/foliage.js';

const highOf = parts => {
  const geometry = partsGeometry(parts);
  geometry.computeBoundingBox();
  return geometry.boundingBox.max.y;
};

test('the street and lawn trees grow near and far, as high as one another', () => {
  for (const name of ['maple', 'ash', 'blackPine', 'blueSpruce']) {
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

test('the poplars rise well above their spread and the juniper covers the ground, near and far', () => {
  for (const [name, form] of [
    ['whitePoplar', 0],
    ['whitePoplar', 1],
    ['creepingJuniper', 0],
  ]) {
    const { near, far } = growKind(name, { form, seed: 11 });
    for (const parts of [near, far]) {
      const geometry = partsGeometry(parts);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox,
        span = Math.max(max.x - min.x, max.z - min.z);
      assert.ok(min.y < 0, 'foot in the ground');
      if (name === 'whitePoplar') {
        assert.ok(max.y > 13 && max.y > span * 1.9, `${max.y} high by ${span}`);
        let firstLeaf = Infinity,
          left = Infinity,
          right = -Infinity;
        for (let i = 0; i < parts.p.length; i += 3) {
          const x = parts.p[i],
            y = parts.p[i + 1];
          if (!parts.b[i + 2]) firstLeaf = Math.min(firstLeaf, y);
          if (y > 0.8 && y < 1.6) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
        assert.ok(firstLeaf > 2.9 && firstLeaf < 5, `first leaf at ${firstLeaf}`);
        assert.ok(right - left > 0.24 && right - left < 0.5, `bole ${right - left} across`);
      } else assert.ok(max.y > 0.65 && max.y < 1.55 && span > 1.65 * max.y, `${max.y} high by ${span}`);
    }
  }
});
