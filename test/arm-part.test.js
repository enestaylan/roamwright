import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { assemble } from '../geometry/builder/assemble.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { FOREARM, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { arm } from '../geometry/people/arm-part.js';
import { hand } from '../geometry/people/hand-part.js';

const WHOLE = { arm: { part: arm }, hand: { part: hand, on: 'arm.wrist' } };
const skinned = () => Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
function made(build, into = new GeometryBuilder()) {
  const joints = build(into),
    { index, attributes } = into.build(false);
  return { joints, index: index.array, ...Object.fromEntries(Object.entries(attributes).map(([name, { array }]) => [name, array])) };
}
const armBy = told => made(into => arm(into, told));
const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);
// The skin's points about the line of a limb from one place to another, a share of the way along it: how far out the middle one of them is.
function thickAt({ position }, from, to, share, over = 0.02) {
  const way = new Vector3().subVectors(to, from),
    long = way.length(),
    out = [];
  way.normalize();
  for (let i = 0; i < position.length; i += 3) {
    const off = new Vector3().fromArray(position, i).sub(from),
      along = off.dot(way);
    if (Math.abs(along - share * long) < over) out.push(off.addScaledVector(way, -along).length());
  }
  assert.ok(out.length > 6, 'there is skin there');
  return out.sort((a, b) => a - b)[out.length >> 1];
}

test('an arm of any skin has the same shape, all of it in that skin', () => {
  const common = armBy({}),
    blue = armBy({ skin: 0x3f6fae });
  assert.deepEqual(blue.position, common.position);
  for (let i = 3; i < blue.color.length; i++) assert.equal(blue.color[i], blue.color[i % 3]);
});

test('its elbow and its wrist lie where its lengths, its size and its bend say', () => {
  const near = (point, x, z) => assert.ok(Math.hypot(point.x - x, point.y, point.z - z) < 1e-9, `${point.toArray()} and not ${x}, ${z}`);
  const straight = armBy({}).joints;
  near(placeOf(straight.elbow), 0, UPPER_ARM);
  near(placeOf(straight.wrist), 0, UPPER_ARM + FOREARM);
  for (const [side, way] of [
    ['right', 1],
    ['left', -1],
  ]) {
    const { elbow, wrist } = armBy({ side, long: [0.5, 0.4], size: 2, bend: Math.PI / 2 }).joints;
    near(placeOf(elbow), 0, 1);
    near(placeOf(wrist), way * 0.8, 1);
  }
});

test('its skin follows it: as thick when it is long or bent as it was, thicker with a build, thinner with hunger', () => {
  const thick = (told, share = 0.5) => {
      const one = armBy(told),
        [elbow, wrist] = [placeOf(one.joints.elbow), placeOf(one.joints.wrist)];
      return thickAt(one, elbow, wrist, share);
    },
    common = thick({});
  assert.ok(common > 0.025 && common < 0.05, `a forearm ${common} m from its middle to its skin`);
  assert.ok(Math.abs(thick({ long: [0.5, 0.5] }) / common - 1) < 0.08);
  assert.ok(Math.abs(thick({ bend: 1.4 }) / common - 1) < 0.08);
  assert.ok(Math.abs(thick({ size: 3 }, 0.5) / common / 3 - 1) < 0.25);
  assert.ok(thick({ build: 1.4 }) > common * 1.1 && thick({ gaunt: 1 }) < common * 0.8);
});

test('it is closed but for the wrist, and a left one is a right one in a mirror, its skin outward', () => {
  for (const side of ['right', 'left']) {
    const { index, position, normal, joints } = armBy({ side }),
      key = i => [0, 1, 2].map(k => position[i * 3 + k].toFixed(6)).join(),
      sides = new Map(),
      [a, b, c, n] = [0, 1, 2, 3].map(() => new Vector3());
    let against = 0;
    for (let t = 0; t < index.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const [from, to] = [key(index[t + k]), key(index[t + ((k + 1) % 3)])];
        sides.set(`${from} ${to}`, (sides.get(`${from} ${to}`) ?? 0) + 1);
        sides.set(`${to} ${from}`, (sides.get(`${to} ${from}`) ?? 0) - 1);
      }
      a.fromArray(position, index[t] * 3);
      b.fromArray(position, index[t + 1] * 3).sub(a);
      c.fromArray(position, index[t + 2] * 3).sub(a);
      if (b.cross(c).dot(n.fromArray(normal, index[t] * 3)) < 0) against++;
    }
    assert.ok(against / (index.length / 3) < 0.01, `${against} triangles of a ${side} arm face in`);
    const wrist = placeOf(joints.wrist).z;
    for (const [name, open] of sides)
      if (open) assert.ok(Number(name.split(' ')[0].split(',')[2]) > wrist - 0.03, `a ${side} arm is open at ${name}`);
  }
});

test('a hand stands on its wrist without a step, whatever their size and build', () => {
  for (const told of [
    {},
    { size: 1.6 },
    { build: 1.35 },
    { fem: true, build: 0.9 },
    { age: 7 },
    { gaunt: 0.8 },
    { bend: 1.1, side: 'left' },
  ]) {
    const [bare, both] = [armBy(told), made(into => assemble(into, WHOLE, told))],
      { wrist } = bare.joints,
      size = wrist.wide / 0.05,
      back = new Matrix4().copy(wrist.at).invert(),
      p = new Vector3(),
      // how far out the skin lies on each of eight sides, just above the wrist (the arm's) and just below it (the hand's)
      ring = (from, to) => {
        const sums = Array.from({ length: 8 }, () => [0, 0]);
        for (let i = 0; i < both.position.length; i += 3) {
          p.fromArray(both.position, i).applyMatrix4(back);
          if (p.z < from * size || p.z > to * size) continue;
          const sum = sums[Math.floor(((Math.atan2(p.y, p.x) / Math.PI + 1) / 2) * 8) % 8];
          sum[0] += Math.hypot(p.x, p.y);
          sum[1]++;
        }
        return sums.map(([sum, count]) => sum / count);
      },
      [above, below] = [ring(-0.03, -0.012), ring(-0.012, -0.002)];
    above.forEach((far, i) => {
      if (Number.isNaN(far + below[i])) return;
      assert.ok(Math.abs(far - below[i]) < 0.004 * size, `${JSON.stringify(told)}: ${far} above the wrist and ${below[i]} below it`);
    });
  }
});

test('on a skeleton each length of it follows its own bone, and the shoulder what it grows out of', () => {
  const followed = ({ skinIndex, skinWeight }) => [...new Set(skinIndex.filter((_, i) => skinWeight[i] > 0))].sort((a, b) => a - b),
    alone = made(into => arm(into, { bone: 5, fore: 6, palm: 7, chest: 2 }), skinned()),
    { joints } = alone;
  assert.deepEqual(followed(alone), [2, 5, 6, 7]);
  assert.deepEqual([joints.shoulder.bone, joints.elbow.bone, joints.wrist.bone], [5, 6, 7]);
  const whole = made(into => assemble(into, WHOLE, { arm: { bone: 5, palm: 7 }, fore: 6 }), skinned());
  assert.deepEqual(followed(whole), [5, 6, 7], 'and so does the hand on it');
});

test('farther off it has fewer triangles and the same outline', () => {
  const sizes = [0, 1, 2].map(detail => armBy({ detail }));
  assert.ok(sizes[1].index.length < sizes[0].index.length * 0.4 && sizes[2].index.length < sizes[1].index.length * 0.5);
  const [elbow, wrist] = [placeOf(sizes[0].joints.elbow), placeOf(sizes[0].joints.wrist)],
    [near, , far] = sizes.map(one => thickAt(one, elbow, wrist, 0.4, 0.05));
  assert.ok(Math.abs(far / near - 1) < 0.15);
});

test('an arm loads nothing of a whole person', () => {
  const loaded = new Set();
  (function load(url) {
    if (loaded.has(url.href)) return;
    loaded.add(url.href);
    for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) load(new URL(path, url));
  })(new URL('../geometry/people/arm-part.js', import.meta.url));
  for (const above of [
    'geometry/people/figure-body.js',
    'geometry/people/person-flesh.js',
    'runtime/kinds/kinds.js',
    'rendering/materials/person-skin.js',
  ])
    assert.ok(!loaded.has(new URL(`../${above}`, import.meta.url).href), `an arm loads ${above}`);
});
