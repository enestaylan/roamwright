/** Loose rock, crags, trunks, roots and mushrooms: what they are told, the ground they stand on, and the joints they give. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { crag } from '../geometry/props/crag-part.js';
import { standing } from '../geometry/props/craft.js';
import { bole, bough, cap, root } from '../geometry/props/growth-parts.js';
import { leafClump } from '../geometry/props/leaf-parts.js';
import { beddedCrag } from '../geometry/stones/bedded-crag.js';
import { roundRelief, sunburst } from '../geometry/props/ornament-parts.js';
import { stone, stones } from '../geometry/props/rock-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

function made(write) {
  const into = new GB(),
    joints = write(into),
    { position } = into.parts(false),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { joints, position, low, high, drawn: into.drawn };
}
const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`);

test('a stone is as large as it is told, by whatever it was made, and as deep in the ground', () => {
  for (const kind of ['broken', 'block', 'slab', 'boulder', 'river']) {
    const { low, high } = made(into => stone(into, { wide: 2, high: 0.8, deep: 1.2, sunk: 0.25, made: kind }));
    near(high[1], 0.8, 0.01, kind);
    near(low[1], -0.8 / 3, 0.01, kind);
    assert.ok(high[0] - low[0] <= 2.01 && high[0] - low[0] > 1.5 && high[2] - low[2] <= 1.21, kind);
  }
  assert.throws(() => stone(new GB(), { made: 'marble' }), /marble.*slab/s);
  const near0 = made(into => stone(into, {})),
    far = made(into => stone(into, { detail: 2 }));
  assert.ok(far.drawn < near0.drawn / 3, `${far.drawn} of ${near0.drawn}`);
});

test('a standing stone with relief keeps its size, and none of its faces is a flat wall', () => {
  const words = { wide: 2.4, high: 6, deep: 2.2, sunk: 0.1, made: 'block' },
    // the largest share of its surface that looks one way, to a few degrees
    flattest = ({ position }) => {
      const ways = new Map();
      let all = 0;
      for (let i = 0; i < position.length; i += 9) {
        const u = [0, 1, 2].map(k => position[i + 3 + k] - position[i + k]),
          v = [0, 1, 2].map(k => position[i + 6 + k] - position[i + k]),
          face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          area = Math.hypot(...face),
          way = face.map(part => Math.round((part / (area || 1)) * 10)).join();
        ways.set(way, (ways.get(way) ?? 0) + area);
        all += area;
      }
      return Math.max(...ways.values()) / all;
    },
    cut = made(into => stone(into, words)),
    worn = made(into => stone(into, { ...words, relief: 0.08 }));
  near(worn.high[1], 6, 0.01, 'its head');
  near(worn.low[1], -6 / 9, 0.01, 'its foot');
  assert.ok(worn.high[0] - worn.low[0] <= 2.41 && worn.high[0] - worn.low[0] > 1.9, 'as wide as it is told');
  assert.ok(flattest(worn) < flattest(cut) / 2, `${flattest(worn)} of it looks one way, ${flattest(cut)} of a cut one`);
  assert.deepEqual(made(into => stone(into, { ...words, relief: 0.08 })).position, worn.position, 'the same seed, the same stone');
  assert.ok(made(into => stone(into, { ...words, relief: 0.08, detail: 2 })).drawn < worn.drawn / 10);
});

test('strewn stones lie on the ground they are told, and only where they may', () => {
  const groundAt = (x, z) => 3 + 0.4 * x - 0.1 * z,
    { position, joints } = made(into =>
      stones(into, { at: standing(20, 0, -7, 0.4), wide: 9, count: 60, least: 0.3, most: 1.4, groundAt, keeps: x => (x < 20 ? 0 : 1) }),
    );
  for (let i = 0; i < position.length; i += 3) {
    assert.ok(position[i] > 18.8 && position[i] < 25.8, `x ${position[i]}`);
    near(position[i + 1], groundAt(position[i], position[i + 2]), 1.7, 'over the ground');
  }
  assert.ok(joints.places.length && joints.places.every(({ wide }) => wide > 0.5));
});

test('what a builder with an origin of its own is given stands there, whole shapes and single corners alike', () => {
  const at = made(into => {
      into.ox = 100;
      into.oz = -40;
      buildThing(into, 'stump', { at: standing(2, 1, 3) });
      buildThing(into, 'boulder', { at: standing(2, 1, 3) });
      assert.equal(into.ox, 100);
    }),
    plain = made(into => {
      buildThing(into, 'stump', { at: standing(2, 1, 3) });
      buildThing(into, 'boulder', { at: standing(2, 1, 3) });
    });
  near(at.low[0] - plain.low[0], 100, 1e-4, 'x');
  near(at.high[2] - plain.high[2], -40, 1e-4, 'z');
  near(at.low[1], plain.low[1], 1e-6, 'y');
});

test('a trunk tells what grows on it how thick and how long to be, and what lies has no bough beneath it', () => {
  const { joints } = made(into => bole(into, { high: 6, thick: 0.6, boughs: 9, roots: 5, top: 'whole' }));
  assert.equal(joints.boughs.length, 9);
  assert.equal(joints.roots.length, 5);
  assert.ok(joints.boughs[0].wide > joints.boughs[8].wide && joints.boughs[0].long > joints.boughs[8].long * 0.8);
  assert.ok(joints.boughs.every(joint => placeOf(joint).y > 1.5 && placeOf(joint).y < 6.2));
  const lying = made(into => bole(into, { high: 6, thick: 0.6, boughs: 20, lies: true }));
  assert.ok(lying.high[0] > 5 && lying.high[1] < 1.4 && lying.low[1] > -0.2, `${lying.low} ${lying.high}`);
  for (const { at } of lying.joints.boughs) assert.ok(new Vector3(0, 0, 1).transformDirection(at).y > -0.36);
});

test('a bough takes its size from the joint it stands on, or is told it', () => {
  const fits = { at: new Matrix4(), wide: 0.2, long: 3 },
    grown = made(into => bough(into, { fits, forks: 0, bends: 0, rise: 0 }));
  near(grown.high[2], 3, 0.1, 'long');
  near(grown.high[0] - grown.low[0], 0.2, 0.03, 'thick');
  near(made(into => bough(into, { fits, long: 1, forks: 0, bends: 0, rise: 0 })).high[2], 1, 0.05, 'told');
});

test('a root follows its ground and ends in it', () => {
  const groundAt = (x, z) => 0.3 * z,
    { position, joints } = made(into => root(into, { long: 4, thick: 0.3, forks: 0, bends: 0.2, groundAt }));
  assert.deepEqual(joints, {});
  for (let i = 0; i < position.length; i += 3) {
    const over = position[i + 1] - groundAt(position[i], position[i + 2]);
    assert.ok(over < 0.35 && (position[i + 2] < 3.8 || over < 0), `${over} m over the ground at ${position[i + 2]}`);
  }
});

test('a trunk leans the way it is told, and by chance where it is not', () => {
  for (const towards of [0, 1.2, -2.5]) {
    const { x, z } = placeOf(bole(new GB(), { high: 8, thick: 0.4, lean: 0.4, towards, bends: 0 }).top);
    near(x, Math.sin(towards) * Math.sin(0.4) * 8, 0.01, 'east');
    near(z, Math.cos(towards) * Math.sin(0.4) * 8, 0.01, 'south');
  }
  const ways = [1, 2, 3].map(seed => placeOf(bole(new GB(), { high: 8, lean: 0.4, seed }).top).x.toFixed(2));
  assert.equal(new Set(ways).size, 3);
});

test('a dead tree has the boughs and roots it is told, and none where that is nought', () => {
  const count = told => buildThing(new GB(), 'deadTree', told),
    bare = count({ boughs: 0, roots: 0 }),
    grown = count({ boughs: 9, roots: 1 });
  assert.equal(bare.trunk.boughs.length, 0);
  assert.deepEqual([bare.limbs, bare.footing], [[], []]);
  assert.equal(grown.limbs.length, 9);
  assert.ok(!Array.isArray(grown.footing), 'one alone is no list');
});

test('a cap has the shape it is told', () => {
  assert.throws(() => cap(new GB(), { shape: 'cone' }), /cone.*bell/s);
  for (const shape of ['dome', 'bell', 'flat', 'funnel']) near(made(into => cap(into, { shape, high: 0.05 })).high[1], 0.05, 0.001, shape);
});

test('a crag gives places round its foot that look away from it, on the ground', () => {
  const groundAt = x => 0.05 * x,
    { joints, high, low } = made(into => crag(into, { at: standing(50, 0, 10, 0.8), wide: 12, high: 6, deep: 8, groundAt }));
  assert.ok(high[1] > 5 && high[1] < 8.5 && low[1] < -0.4, `${low[1]} ${high[1]}`);
  for (const joint of [joints.front, ...joints.foot]) {
    const { x, y, z } = placeOf(joint),
      out = new Vector3(0, 0, 1).transformDirection(joint.at);
    near(y, groundAt(x), 1e-6, 'on the ground');
    assert.ok(out.x * (x - 50) + out.z * (z - 10) > 3, 'it looks away');
  }
});

test('moss covers the foot of a trunk as far up as it is told, and takes nothing from its height', () => {
  const told = { high: 4, thick: 0.5, seed: 3, detail: 0 },
    colours = options => {
      const into = new GB();
      bole(into, { ...told, ...options });
      const { position, color } = into.parts(false);
      return Array.from({ length: position.length / 3 }, (_, i) => ({ y: position[i * 3 + 1], green: color[i * 3 + 1] > color[i * 3] }));
    },
    grown = colours({ moss: 0x3c6b2a, mossy: 0.4 });
  assert.ok(!colours({}).some(({ green }) => green));
  assert.ok(grown.filter(({ y }) => y < 1).every(({ green }) => green));
  assert.ok(grown.filter(({ y }) => y > 2.4).every(({ green }) => !green));
  near(Math.max(...grown.map(({ y }) => y)), Math.max(...colours({}).map(({ y }) => y)), 1e-6, 'its height');
});

test('a sunburst is as broad as the back it crowns, and its rays reach as far as they are told', () => {
  const { low, high } = made(into => sunburst(into, { fits: { wide: 1.2 }, reach: 0.5, rays: 9 }));
  near(high[0] - low[0], 1.22, 1e-6, 'its rail');
  assert.ok(high[1] > 0.5 && high[1] < 0.7);
});

test('a round relief stands on its foot against its wall, as broad and as thick as it is told, with as many blocks as asked for', () => {
  const { low, high } = made(into => roundRelief(into, { wide: 2.5, thick: 0.16 })),
    corners = options => made(into => roundRelief(into, options)).position.length,
    each = corners({ blocks: 1 }) - corners({ blocks: 0 });
  near(high[0] - low[0], 2.5, 0.01, 'its breadth');
  near(low[1], 0, 0.01, 'its foot');
  near(low[2], 0, 1e-3, 'its back');
  assert.ok(high[2] > 0.16 && high[2] < 0.2);
  assert.equal(corners({ blocks: 11 }) - corners({ blocks: 0 }), each * 11);
});

test("what stands on a crag stands on its rock, though the crag's beds dip", () => {
  const options = { wide: 16, high: 5, dip: 0.3, seed: 6 },
    { joints, position } = made(into => crag(into, options)),
    { at, wide, deep, rises } = joints.top;
  for (const [across, along] of [
    [-0.4, 0.1],
    [0, 0],
    [0.4, -0.1],
  ]) {
    // prettier-ignore
    const [x, z] = [across * wide, along * deep],
      height = placeOf({ at }).y + rises(x, z);
    let highest = -Infinity;
    for (let i = 0; i < position.length; i += 3)
      if (Math.hypot(position[i] - x, position[i + 2] - z) < 3) highest = Math.max(highest, position[i + 1]);
    assert.ok(height <= highest + 1e-6 && height > 3, `${height} m under ${highest}`);
  }
  assert.notEqual(rises(-0.4 * wide, 0).toFixed(2), rises(0.4 * wide, 0).toFixed(2));
});

test('a rock has the colour it is told, as a number or as its three shares', () => {
  for (const name of ['boulder', 'rock', 'slab', 'standingStone'])
    for (const colour of [0xc02010, [0.5, 0.01, 0.005]]) {
      const into = new GB();
      buildThing(into, name, { stone: colour, soil: 0 });
      const { color } = into.parts(false);
      assert.ok(color[0] > color[1] * 5, `${name} is not red`);
    }
});

test('a crag is laid in beds of uneven height, broken by joints and stepped back, as large as it is told', () => {
  const told = { wide: 9, deep: 6, high: 5, sunk: 0.5, beds: 7, uneven: 0.7, banded: 0.1, step: 0.02, dip: 0, undercut: 0.1, seed: 5 },
    { corners, triangles, ledges } = beddedCrag(told),
    top = Math.max(...corners.map(([, y]) => y));
  near(top, 5, 0.6, 'high');
  assert.ok(triangles.every(corner => corner < corners.length));
  assert.ok(ledges.length, 'something can lie on it');
  assert.ok(beddedCrag({ ...told, detail: 2 }).triangles.length < triangles.length / 6);
  assert.notDeepEqual(beddedCrag({ ...told, seed: 6 }).corners[40], corners[40]);
});

test('leaves hang round their joint as wide as they are told, and are one mass from afar', () => {
  const close = made(into => leafClump(into, { wide: 2, high: 1.4 })),
    far = made(into => leafClump(into, { wide: 2, high: 1.4, detail: 2 }));
  near(close.high[0] - close.low[0], 2.2, 0.5, 'wide');
  near(far.high[1] - far.low[1], 1.4, 0.4, 'high');
  assert.ok(far.drawn < close.drawn / 6);
  const { joints } = made(into => buildThing(into, 'leafTree'));
  assert.equal(joints.leaves.length, joints.limbs.length);
});

test('a tree told several colours of leaves has whole clumps of each, and its leaves go with the soft stuff', () => {
  const kit = { wood: new GB(), cloth: new GB() },
    seen = new Set();
  buildThing(kit, 'leafTree', { leaf: [0x20c020, 0xc02020], mottled: 0, seed: 3 });
  const { color } = kit.cloth.parts(false);
  for (let i = 0; i < color.length; i += 3) seen.add(color[i + 1] > color[i] ? 'green' : 'red');
  assert.deepEqual([...seen].sort(), ['green', 'red']);
  assert.ok(kit.wood.drawn > 0, 'the trunk stays with the wood');
});
