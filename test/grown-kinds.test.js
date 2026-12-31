// Trees asked for by name, here or on a worker: every kind and form grows, its own greens reach its leaves, and an unknown name is refused in one line.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { growTree } from '../geometry/plants/tree-grow.js';
import { TREE_KINDS } from '../geometry/plants/tree-kinds.js';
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

test('the breadth of a conifer follows its branch angles in both forms', () => {
  const slender = growKind('cypress'),
    broad = growKind('cypress', { whorls: { pitch: [0.4, 1.05], reach: 3.6 } }),
    width = parts => {
      const tree = partsGeometry(parts);
      tree.computeBoundingBox();
      return tree.boundingBox.max.x - tree.boundingBox.min.x;
    };
  for (const form of ['near', 'far']) assert.ok(width(broad[form]) > width(slender[form]) * 1.5);
  assert.throws(() => growKind('maple', { whorls: { reach: 2 } }), /no whorls/);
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

test('a staked poplar keeps a thin clear stem under its crown at every distance', () => {
  const { near, far } = growKind('youngPoplar', { seed: 11 });
  for (const parts of [near, near.light.wood, far]) {
    let foot = Infinity,
      top = -Infinity,
      lowLeaf = Infinity,
      widest = 0;
    for (let i = 0; i < parts.p.length; i += 3) {
      const y = parts.p[i + 1];
      if (!parts.b[i + 2]) {
        lowLeaf = Math.min(lowLeaf, y);
        continue;
      }
      foot = Math.min(foot, y);
      top = Math.max(top, y);
      if (y >= 0 && y < 1.5) widest = Math.max(widest, Math.hypot(parts.p[i], parts.p[i + 2]));
    }
    assert.ok(foot < 0 && top > 2, 'wood reaches from the soil into the crown');
    assert.ok(widest > 0 && widest < 0.05, 'stem fits the tie');
    if (parts !== near.light.wood) assert.ok(lowLeaf > 1.7 && lowLeaf < 2.6, 'leaves clear the stakes');
  }
});

test('a black pine is a dense cone on a short stem, and no plates of needles with sky between them', () => {
  const { species, forms, stream } = TREE_KINDS.blackPine;
  forms.forEach((form, index) => {
    const { twigs } = growTree({ ...species, ...form }, stream + index),
      heights = twigs.map(({ p }) => p[1]),
      [foot, top] = [Math.min(...heights), Math.max(...heights)],
      half = (form.leaf ?? species.leaf).card * 0.45,
      wideAt = (from, to) =>
        Math.max(...twigs.filter(({ p }) => p[1] >= from * top && p[1] < to * top).map(({ p }) => Math.hypot(p[0], p[2])));
    assert.ok(foot < top * 0.28, `${index}: green from ${foot.toFixed(1)} m of ${top.toFixed(1)}`);
    assert.ok(wideAt(0.88, 1.01) < wideAt(0.3, 0.6) * 0.75, `${index}: it narrows to its top`);
    // seen from the side: how much of the crown is green from its one edge to the other
    let green = 0,
      all = 0;
    for (let y = top * 0.3; y < top * 0.85; y += 0.25) {
      const near = twigs.filter(({ p }) => Math.abs(p[1] - y) < half).map(({ p }) => p[0]);
      for (let x = Math.min(...near); x <= Math.max(...near); x += 0.25) {
        all++;
        if (near.some(at => Math.abs(at - x) < half)) green++;
      }
    }
    assert.ok(green / all > 0.9, `${index}: green over ${Math.round((green / all) * 100)} of 100`);
  });
});
