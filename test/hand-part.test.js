import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { assemble } from '../geometry/builder/assemble.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { hand, handSizeAt } from '../geometry/people/hand-part.js';
import { C } from '../geometry/builder/primitives.js';
import { haft } from '../geometry/props/tool-parts.js';

function madeBy(told) {
  const into = new GeometryBuilder(),
    joints = hand(into, told),
    { index, attributes } = into.build(false),
    { position, normal, color } = attributes;
  return { position: position.array, normal: normal.array, color: color.array, index: index.array, joints };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at);
const longest = ({ position }) => position.reduce((far, value, i) => (i % 3 === 2 ? Math.max(far, value) : far), 0);

test('a hand of any skin has the same shape, and every point of it that skin or its nails', () => {
  const common = madeBy({}),
    blue = madeBy({ skin: 0x3f6fae });
  assert.deepEqual(blue.position, common.position);
  for (let i = 0; i < blue.color.length; i += 3) assert.ok(blue.color[i + 2] > blue.color[i], 'more blue than red, nails too');
  const painted = madeBy({ skin: 0x3f6fae, nail: 0xff0000 }),
    red = Math.fround(C(0xff0000)[0]);
  assert.ok(painted.color.some((value, i) => i % 3 === 0 && value === red && painted.color[i + 2] === 0));
});

test('its size goes with its age, and may be said by itself', () => {
  const grown = longest(madeBy({ grip: 'flat' })),
    child = longest(madeBy({ grip: 'flat', age: 5 })),
    giant = longest(madeBy({ grip: 'flat', size: 3 }));
  assert.ok(grown > 0.17 && grown < 0.21, `a grown hand is ${grown} m long`);
  assert.ok(Math.abs(child / grown - handSizeAt(5)) < 0.03);
  assert.ok(Math.abs(giant / grown - 3) < 0.01);
  for (let years = 1; years < 19; years++) assert.ok(handSizeAt(years) >= handSizeAt(years - 1));
});

test('it has as many fingers as asked for, each with a joint at its end', () => {
  for (const fingers of [2, 3, 4, 5, 6]) {
    const { joints, position } = madeBy({ fingers, grip: 'flat' });
    assert.equal(joints.fingers.length, fingers);
    for (const joint of [...joints.fingers, joints.thumb]) {
      const end = placeOf(joint);
      let near = Infinity;
      for (let i = 0; i < position.length; i += 3)
        near = Math.min(near, Math.hypot(position[i] - end.x, position[i + 1] - end.y, position[i + 2] - end.z));
      assert.ok(near < 0.012, `a finger's end is ${near} m from the skin`);
    }
  }
});

test('a left hand is a right one in a mirror, its skin still outward', () => {
  const right = madeBy({ grip: 'spread' }),
    left = madeBy({ grip: 'spread', side: 'left' });
  assert.ok(placeOf(right.joints.thumb).x > 0.05 && placeOf(left.joints.thumb).x < -0.05);
  const inside = ({ position, normal, index }) => {
    let against = 0;
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(position, index[i] * 3);
      b.fromArray(position, index[i + 1] * 3).sub(a);
      c.fromArray(position, index[i + 2] * 3).sub(a);
      if (b.cross(c).dot(new Vector3().fromArray(normal, index[i] * 3)) < 0) against++;
    }
    return against / (index.length / 3);
  };
  assert.ok(inside(right) < 0.02 && inside(left) < 0.02, `${inside(right)} and ${inside(left)} of the triangles face in`);
});

test('what it is closed on lies in its fingers, whatever its size', () => {
  for (const [size, radius] of [
    [1, 0.0145],
    [0.7, 0.01],
    [2, 0.03],
  ]) {
    const { joints, position } = madeBy({ size, grip: radius }),
      from = new Matrix4().copy(joints.held.at).invert(),
      at = new Vector3(),
      round = new Set();
    let nearest = Infinity;
    for (let i = 0; i < position.length; i += 3) {
      at.fromArray(position, i).applyMatrix4(from);
      if (Math.abs(at.z) > 0.03 * size) continue;
      const off = Math.hypot(at.x, at.y);
      nearest = Math.min(nearest, off);
      if (off < radius + 0.02 * size) round.add(Math.floor(((Math.atan2(at.y, at.x) + Math.PI) / (2 * Math.PI)) * 8) % 8);
    }
    assert.ok(nearest > radius - 0.004 * size, `skin ${nearest} m from the middle of a stick ${radius} m thick`);
    assert.ok(round.size >= 6, `skin on ${round.size} of 8 sides of it`);
    assert.equal(joints.held.wide, 2 * radius);
  }
  const { stick } = assemble(new GeometryBuilder(), {
    hand: { part: hand, grip: 0.0145, side: 'left' },
    stick: { part: haft, on: 'hand.held' },
  });
  assert.ok(stick.top);
});

test('scars lie on its back, on the skin, and the same seed lays the same', () => {
  const plain = madeBy({ grip: 'flat' }),
    scarred = madeBy({ grip: 'flat', scars: 4, seed: 7 });
  assert.ok(scarred.position.length > plain.position.length);
  assert.deepEqual(scarred.position.slice(0, plain.position.length), plain.position, 'the hand under them is as it was');
  for (let i = plain.position.length; i < scarred.position.length; i += 3) {
    let near = Infinity;
    for (let k = 0; k < plain.position.length; k += 3)
      near = Math.min(near, Math.hypot(...[0, 1, 2].map(axis => scarred.position[i + axis] - plain.position[k + axis])));
    assert.ok(near < 0.009, `a scar ${near} m off the skin`);
  }
  assert.deepEqual(madeBy({ grip: 'flat', scars: 4, seed: 7 }).position, scarred.position);
  assert.notDeepEqual(madeBy({ grip: 'flat', scars: 4, seed: 8 }).position, scarred.position);
});

test('a ring colours its own finger alone', () => {
  const gold = C(0xc9a13b).map(Math.fround),
    ringAt = finger => {
      const { color, position } = madeBy({ grip: 'spread', rings: [0, 1, 2, 3].map(own => (own === finger ? 0xc9a13b : null)) }),
        across = [];
      for (let i = 0; i < color.length; i += 3) if (gold.every((value, axis) => color[i + axis] === value)) across.push(position[i]);
      assert.ok(across.length > 2 && Math.max(...across) - Math.min(...across) < 0.03, 'one band round one finger');
      return Math.max(...across);
    },
    places = [0, 1, 2, 3].map(ringAt);
  for (let finger = 1; finger < 4; finger++) assert.ok(places[finger] < places[finger - 1] - 0.01, 'from the thumb outward');
});

test('it moves with the bones it is told, and stands where it is put', () => {
  const into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] }), // a builder of a skinned body
    { fingers, wrist } = hand(into, { at: new Matrix4().makeTranslation(1, 2, 3), bone: 5, first: 20 }),
    { skinIndex, position } = into.build(false).attributes;
  assert.ok(new Set(skinIndex.array).size > 5, 'its fingers have bones of their own');
  assert.equal(wrist.bone, 5);
  assert.equal(new Set(fingers.map(joint => joint.bone)).size, 4);
  for (let i = 0; i < position.array.length; i += 3) assert.ok(Math.abs(position.array[i] - 1) < 0.2 && position.array[i + 2] > 2.8);
});

test('a word it does not know is refused in one line', () => {
  const refused = (told, said) => assert.throws(() => hand(new GeometryBuilder(), told), said);
  refused({ skinn: 1 }, /hand has no "skinn"\. Did you mean "skin"\?/);
  refused({ fingers: 9 }, /fingers is 9, and may be 2 to 6/);
  refused({ side: 'both' }, /side is "both", and may be "left" or "right"/);
  refused({ grip: 'fist' }, /there is no grip "fist"/);
});

test('a hand loads nothing of a whole person', () => {
  const loaded = new Set();
  (function load(url) {
    if (loaded.has(url.href)) return;
    loaded.add(url.href);
    for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) load(new URL(path, url));
  })(new URL('../geometry/people/hand-part.js', import.meta.url));
  for (const above of [
    'geometry/people/figure-body.js',
    'geometry/people/figure-hands.js',
    'runtime/kinds/kinds.js',
    'rendering/materials/person-skin.js',
  ])
    assert.ok(!loaded.has(new URL(`../${above}`, import.meta.url).href), `a hand loads ${above}`);
});
