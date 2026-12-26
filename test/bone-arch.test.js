import assert from 'node:assert/strict';
import { test } from 'node:test';
import { archLine, archSeat, buildBoneArch } from '../geometry/props/bone-arch.js';
import { strewSplinters } from '../geometry/props/bone-field.js';
import { splinteredMass } from '../geometry/props/splintered-mass.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { mulberry32 } from '../math/numbers/random.js';

const gathered = write => {
  const places = [];
  write({ add: (shape, tone, { elements }) => places.push(elements.slice(12, 15)) });
  return places;
};

test('the line of an arch goes up one side, over its crown and down the other', () => {
  const { long, at } = archLine({ radius: 2, spring: 3 });
  assert.ok(Math.abs(long - (6 + 2 * Math.PI)) < 1e-9);
  assert.deepEqual(at(0), [-2, 0, 0]);
  const [x, y, z] = at(long / 2, 0.5, 0.3);
  assert.ok(Math.abs(x) < 1e-9 && Math.abs(y - 5.5) < 1e-9 && z === 0.3);
  assert.deepEqual(at(long - 1), [2, 1, 0]);
});

test('an arch of bones keeps its opening free, and its loose bones lie about its feet on the ground', () => {
  const groundAt = x => 0.1 * x,
    random = mulberry32(5),
    bare = gathered(sink => buildBoneArch(sink, { radius: 2, spring: 3, thick: 1, heap: 0, random })),
    heaped = gathered(sink => buildBoneArch(sink, { radius: 2, spring: 3, thick: 1, heap: 20, groundAt, random: mulberry32(5) }));
  assert.equal(heaped.length, bare.length + 40);
  for (const [x, y] of bare) assert.ok(y > 3 ? Math.abs(Math.hypot(x, y - 3) - 2) < 0.75 : Math.abs(Math.abs(x) - 2) < 0.75, `${x} ${y}`);
  assert.ok(Math.max(...bare.map(([, y]) => y)) > 5);
});

test('splinters lie on the ground within their rectangle', () => {
  const groundAt = (x, z) => 2 + 0.1 * x - 0.2 * z,
    places = gathered(sink => strewSplinters(sink, { x: 3, wide: 4, deep: 8, count: 200, groundAt, random: mulberry32(2) }));
  assert.equal(places.length, 200);
  for (const [x, y, z] of places) assert.ok(Math.abs(x - 3) < 2.3 && Math.abs(z) < 4.3 && Math.abs(y - groundAt(x, z)) < 0.03);
});

test('a splintered mass is built about its middle, as tall as it is told beside its breadth', () => {
  const into = new GeometryBuilder();
  splinteredMass(into, { broad: 2, tall: 2, pieces: 0, seed: 4 });
  const whole = into.build();
  whole.computeBoundingBox();
  const { min, max } = whole.boundingBox;
  assert.ok(Math.abs(min.y + 2) < 0.15 && Math.abs(max.y - 2) < 0.15 && max.x < 1.4);
  const broken = new GeometryBuilder();
  splinteredMass(broken, { broad: 2, tall: 2, pieces: 6, seed: 4 });
  assert.ok(broken.build().attributes.position.count > whole.attributes.position.count);
});

test('what lies on an arch looks out of it, along it or as far askew as it is told', () => {
  const shape = { radius: 2.5, spring: 3.7 },
    { long } = archLine(shape),
    column = (seat, k) => seat.elements.slice(k * 4, k * 4 + 3).map(v => Math.round(v * 100) / 100 + 0),
    foot = archSeat(shape, { s: 1, around: Math.PI / 2, out: 0.6 }),
    crown = archSeat(shape, { s: long / 2, out: 0.6 }),
    down = archSeat(shape, { s: 1, out: 0.6, askew: Math.PI });
  assert.deepEqual(column(foot, 3), [-2.5, 1, 0.6]);
  assert.deepEqual([column(foot, 1), column(foot, 2)], [[0, 1, 0], [0, 0, 1]]); // prettier-ignore
  assert.deepEqual(column(crown, 2), [0, 1, 0]);
  assert.equal(column(crown, 3)[1], 6.8);
  assert.deepEqual(column(down, 1), [0, -1, 0]);
  assert.ok(Math.abs(foot.determinant() - 1) < 1e-6, 'it is turned, not mirrored');
});
