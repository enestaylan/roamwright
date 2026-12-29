import assert from 'node:assert/strict';
import test from 'node:test';
import { barkPixels, BARKS } from '../geometry/plants/bark-atlas.js';
import { growTree } from '../geometry/plants/tree-grow.js';
import { boleNodes, crownLobes, growToLight, lightPoints, limbsOf } from '../geometry/plants/tree-skeleton.js';
import * as species from '../geometry/plants/tree-species.js';
import { createTrees, growKind } from '../geometry/plants/plant-trees.js';
import { montaneTree } from '../geometry/plants/montane-woods.js';
import { mulberry32 } from '../math/numbers/random.js';

const KINDS = Object.entries(species).filter(([, value]) => value.bole),
  triangles = parts => parts.l.length / 3,
  length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('a limb thins from its foot to its tip, and by the pipe rule carries what it parts into', () => {
  const random = mulberry32(7),
    { bole, crown, shoots, wood } = species.OAK,
    nodes = boleNodes({ height: bole.height, step: shoots.step, lean: [0, 0], wander: bole.wander, random });
  growToLight(nodes, lightPoints(crownLobes(crown, random), 900, random), { ...shoots, clear: bole.clear, random });
  const { axes, radius } = limbsOf(nodes, wood),
    carried = new Float64Array(nodes.length);
  nodes.forEach(({ parent }, i) => parent >= 0 && (carried[parent] += radius[i] ** wood.exponent));
  let forks = 0;
  nodes.forEach((_, i) => {
    if (!carried[i]) return;
    const own = radius[i] ** wood.exponent;
    assert.ok(own >= carried[i] - 1e-9, 'no wood is thinner than what it carries');
    assert.ok(own - carried[i] < radius[radius.length - 1] ** wood.exponent * 1.5, 'nor stouter by more than its own shoot');
    forks++;
  });
  assert.ok(forks > 100);
  assert.ok(Math.abs(radius[0] - wood.girth) < 1e-9, 'the bole has the species’ girth');
  for (const { path, radii, from } of axes) {
    for (let k = 1; k < radii.length; k++) assert.ok(radii[k] <= radii[k - 1] + 1e-9, 'a limb never swells outward');
    assert.ok(!from || nodes.some(({ p }) => length(p, path[0]) < 1e-9), 'and begins at the heart of the wood it leaves');
  }
});

for (const [name, kind] of KINDS)
  test(`${name}: joined, rooted, the same from the same seed`, () => {
    const tree = growTree(kind, 977),
      { near, far, limbs, twigs } = tree;
    assert.ok(near.p.every(Number.isFinite) && near.n.every(Number.isFinite) && far.p.every(Number.isFinite), 'every number is a number');
    // every limb starts on another's line, every leafy twig at the end of wood
    const wood = new Set(limbs.flatMap(({ path }) => path.map(p => p.join())));
    limbs.slice(1).forEach(({ path }) => assert.ok(wood.has(path[0].join()), 'a limb leaves another'));
    if (!kind.leaf?.streamer) for (const { p } of twigs) assert.ok(wood.has(p.join()), 'a leafy twig is on the wood');
    // its foot is under the ground all round
    let lowest = Infinity;
    for (let i = 1; i < near.p.length; i += 3) lowest = Math.min(lowest, near.p[i]);
    assert.ok(lowest < -0.25, `its roots go down into the ground (${lowest})`);
    // near and far share an outline
    const extent = parts => {
      const high = [0, 0, 0];
      parts.p.forEach((v, i) => (high[i % 3] = Math.max(high[i % 3], Math.abs(v))));
      return high;
    };
    extent(near).forEach((v, a) => assert.ok(Math.abs(v - extent(far)[a]) < Math.max(1, v * 0.15), `as large far as near (${a})`));
    // what it costs
    assert.ok(triangles(near) < 26000, `near: ${triangles(near)} triangles`);
    assert.ok(triangles(far) < 4200 && triangles(far) < triangles(near) * 0.35, `far: ${triangles(far)}`);
    assert.deepEqual(growTree(kind, 977).near.p, near.p);
    assert.notDeepEqual(growTree(kind, 978).near.p, near.p);
    if (!kind.leaf) return;
    // leaves enough for its crown: card area over the ground its crown covers
    const [wide, , deep] = extent(near),
      cover = (twigs.length * kind.leaf.each * kind.leaf.card ** 2) / (Math.PI * wide * deep);
    assert.ok(cover > 1.2 && cover < (kind.whorls ? 90 : 26), `${cover.toFixed(1)} m² of sprays to a m² of ground`);
  });

test('a crown set on a bole of the caller’s own has no roots and nothing under its bare height', () => {
  const { near } = createTrees({ seed: 3 }).cedar(0, { crownOnly: true });
  let low = Infinity;
  for (let i = 1; i < near.p.length; i += 3) low = Math.min(low, near.p[i]);
  assert.ok(low > 1.5, `its lowest point is ${low.toFixed(2)} m up`);
});

test('variants of a kind differ, and a birch has several stems', () => {
  const { conifer } = createTrees();
  assert.notEqual(conifer(0).near.p.length, conifer(1).near.p.length);
  assert.ok(montaneTree('birch', 1).near.p.length > montaneTree('birch', 0).near.p.length * 1.2, 'three stems to two');
  const { near } = montaneTree('redwood', 0);
  assert.equal(near.b.length, near.p.length, 'every vertex knows its bark');
});

test('every bark repeats without a seam', () => {
  const size = 128;
  for (const [name, kind] of Object.entries(BARKS)) {
    const data = barkPixels(kind, size),
      step = (a, b) => {
        let sum = 0;
        for (let x = 0; x < size; x++) sum += Math.abs(data[(a * size + x) * 2] - data[(b * size + x) * 2]);
        return sum / size;
      };
    let inside = 0;
    for (let y = 1; y < size; y++) inside = Math.max(inside, step(y - 1, y));
    assert.ok(
      step(size - 1, 0) <= inside * 1.35 + 1,
      `${name}: ${step(size - 1, 0).toFixed(1)} over its edge, at most ${inside.toFixed(1)} within`,
    );
  }
});

test('the plane of a walk has room under its crown in both views', () => {
  const { near, far } = growKind('plane');
  for (const { p } of [near, far]) {
    let span = 0;
    for (let i = 0; i < p.length; i += 3) {
      const across = Math.hypot(p[i], p[i + 2]);
      if (p[i + 1] > 1 && p[i + 1] < 2.5) assert.ok(across < 0.7);
      span = Math.max(span, across);
    }
    assert.ok(span > 2);
  }
});
