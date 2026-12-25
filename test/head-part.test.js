import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { assemble, definePart, jointAt } from '../geometry/builder/assemble.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { eye } from '../geometry/people/eye-part.js';
import { face } from '../geometry/people/face-part.js';
import { beard, hair } from '../geometry/people/hair-part.js';
import { HEAD_PARTS, head } from '../geometry/people/head-part.js';

function madeBy(make, told, builder = new GeometryBuilder(), parts) {
  const joints = make(builder, told, parts),
    { index, attributes } = builder.build(false),
    { position, color, skinIndex } = attributes;
  return { position: position.array, color: color.array, index: index.array, bones: skinIndex?.array, joints };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at);
const spanOf = ({ position }, axis) => {
  let [low, high] = [Infinity, -Infinity];
  for (let i = axis; i < position.length; i += 3) [low, high] = [Math.min(low, position[i]), Math.max(high, position[i])];
  return [low, high];
};
const heightOf = made => spanOf(made, 1)[1] - spanOf(made, 1)[0];

test('a face of any skin has the same shape, in that skin', () => {
  const told = { cut: 'bald', beardCut: 'none', brow: 0, seed: 4 },
    common = madeBy(face, told),
    blue = madeBy(face, { ...told, skin: 0x3f6fae, lips: 0x35508a });
  assert.deepEqual(blue.position, common.position);
  let bluer = 0;
  for (let i = 0; i < blue.color.length; i += 3) bluer += blue.color[i + 2] > blue.color[i] ? 1 : 0;
  assert.ok(
    bluer / (blue.color.length / 3) > 0.8,
    `${bluer} points are more blue than red; the rest are teeth, tongue and what lies behind the lids`,
  );
});

test('the seed makes it somebody, and traits a people', () => {
  const [a, again, other] = [1, 1, 2].map(seed => madeBy(face, { seed, detail: 1 }).position);
  assert.deepEqual(a, again);
  assert.notDeepEqual(a, other);
  const [one, two] = [1, 2].map(seed => madeBy(face, { seed, detail: 1, varied: 0 }).position);
  const furthest = one.reduce((far, value, i) => Math.max(far, Math.abs(value - two[i])), 0);
  assert.ok(furthest < 0.004, `without variety two of them differ by ${furthest} m`);
  const wide = made => spanOf(made, 0)[1];
  assert.ok(wide(madeBy(face, { ears: false, traits: { wide: 1.15 } })) > wide(madeBy(face, { ears: false })) * 1.05);
});

test('its size goes with its age, and may be said by itself', () => {
  const told = { cut: 'bald', beardCut: 'none', varied: 0, detail: 1 },
    grown = heightOf(madeBy(head, told));
  assert.ok(grown > 0.3 && grown < 0.38, `a head with its neck is ${grown} m high`);
  assert.ok(heightOf(madeBy(head, { ...told, age: 2 })) < grown * 0.92);
  assert.ok(Math.abs(heightOf(madeBy(head, { ...told, size: 4 })) / grown - 4) < 0.05);
});

test('a head puts eyes, hair and a beard where they belong, and each follows the others', () => {
  const { joints } = madeBy(head, { beardCut: 'full', size: 2 }),
    { eyes, crown, mouth, ears, brow, neck } = joints.face;
  assert.ok(placeOf(eyes[0]).x * placeOf(eyes[1]).x < 0 && Math.abs(placeOf(eyes[0]).x) > 0.05);
  assert.ok(placeOf(crown).y > placeOf(brow).y && placeOf(brow).y > placeOf(eyes[0]).y && placeOf(eyes[0]).y > placeOf(mouth).y);
  assert.ok(Math.abs(placeOf(ears[0]).z) < placeOf(mouth).z);
  assert.ok(placeOf(neck).length() < 1e-9, 'it stands on its neck');
  assert.equal(joints.eyes.length, 2);
});

test('one part of it may be told something of its own, replaced or left out', () => {
  const horned = [],
    horn = definePart('horn', { skin: [0xffffff] }, (into, { at }) => {
      horned.push(new Vector3().setFromMatrixPosition(at));
      return { tip: jointAt({ at }, 0.1) };
    });
  const count = (told, parts) => madeBy(head, { detail: 1, ...told }, new GeometryBuilder(), parts).index.length,
    whole = count({ cut: 'long', beardCut: 'full' });
  assert.ok(count({ cut: 'long', beardCut: 'full', hair: null }) < whole);
  assert.ok(count({ cut: 'long', beardCut: 'full', beard: null }) < whole);
  assert.ok(count({ cut: 'long', beardCut: 'full', eyes: null }) < whole);
  const { joints } = madeBy(head, { detail: 1 }, new GeometryBuilder(), { ...HEAD_PARTS, horn: { part: horn, on: 'face.brow' } });
  assert.ok(horned[0].distanceTo(placeOf(joints.face.brow)) < 1e-9);
  assert.ok(joints.horn.tip);
});

test('an eye looks along its joint, in any colour, and is as large as its face has it', () => {
  const ballOf = size =>
    placeOf(madeBy(head, { size, detail: 1 }).joints.eyes[0].gaze).z - placeOf(madeBy(head, { size, detail: 1 }).joints.face.eyes[0]).z;
  assert.ok(Math.abs(ballOf(3) / ballOf(1) - 3) < 1e-6);
  const made = madeBy(eye, { iris: 0xc9a13b, detail: 1 });
  assert.ok(spanOf(made, 2)[1] > 0.011 && spanOf(made, 0)[1] < 0.013);
  const yellow = madeBy(eye, { iris: 0xc9a13b }).color,
    blue = madeBy(eye, { iris: 0x3f6fae }).color;
  assert.notDeepEqual(yellow, blue);
  assert.notDeepEqual(madeBy(eye, { pupil: 'slit' }).color, madeBy(eye, {}).color);
});

test('hair and a beard lie on the head at every level, in their own colours', () => {
  // (at its edge the shell has the skin's colour)
  for (const detail of [0, 1, 2]) {
    const red = made => {
      let n = 0;
      for (let i = 0; i < made.color.length; i += 3) n += made.color[i] > 3 * made.color[i + 1] ? 1 : 0;
      return n / (made.color.length / 3);
    };
    const wig = madeBy(hair, { cut: 'short', hairColour: 0xff2000, detail }),
      chin = madeBy(beard, { beardCut: 'full', hairColour: 0x101010, beardColour: 0xff2000, detail });
    assert.ok(red(wig) > 0.4, `${red(wig)} of the hair is its colour at detail ${detail}`);
    assert.ok(red(chin) > 0.4, `${red(chin)} of the beard is its colour at detail ${detail}`);
    assert.ok(spanOf(wig, 1)[1] > spanOf(chin, 1)[1] + 0.05, 'a beard hangs lower than hair');
  }
});

test('farther off it has fewer triangles', () => {
  const [near, far, light] = [0, 1, 2].map(detail => madeBy(head, { detail, beardCut: 'full' }).index.length / 3);
  assert.ok(near < 90000 && far < 4500 && light < 1300, `${near}, ${far} and ${light} triangles`);
});

test('it moves with the bones it is told, and stands where it is put', () => {
  const into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] }), // a builder of a skinned body
    { bones, position, joints } = madeBy(
      head,
      { at: new Matrix4().makeTranslation(1, 2, 3), bone: 5, face: { bones: { jaw: 6, eye: [7, 8] } }, detail: 1 },
      into,
    ),
    used = new Set(bones);
  for (const bone of [5, 6, 7, 8]) assert.ok(used.has(bone), `nothing of it follows bone ${bone}`);
  assert.equal(joints.face.mouth.bone, 6);
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.abs(position[i] - 1) < 0.2 && position[i + 2] > 2.7);
});

test('a word it does not know is refused in one line', () => {
  const refused = (told, said) => assert.throws(() => head(new GeometryBuilder(), told), said);
  refused({ face: { skinn: 1 } }, /face has no "skinn"\. Did you mean "skin"\?/);
  refused({ cut: 'mohican' }, /There is no cut "mohican"\. There are /);
  refused({ beardCut: 'goat' }, /There is no beard "goat"\. There are /);
  assert.throws(() => eye(new GeometryBuilder(), { pupil: 'star' }), /pupil/);
});

test('the parts of a head are one recipe with whatever stands beside them', () => {
  const into = new GeometryBuilder(),
    { eyes } = assemble(into, { face: { part: face }, eyes: { part: eye, on: 'face.eyes' } }, { skin: 0x6f9a62, detail: 1 });
  assert.equal(eyes.length, 2);
});

test('no part of a head loads a whole person', () => {
  for (const part of ['eye-part.js', 'face-part.js', 'hair-part.js', 'head-part.js']) {
    const loaded = new Set();
    (function load(url) {
      if (loaded.has(url.href)) return;
      loaded.add(url.href);
      for (const [, path] of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) load(new URL(path, url));
    })(new URL(`../geometry/people/${part}`, import.meta.url));
    for (const above of [
      'geometry/people/figure-body.js',
      'geometry/people/figure-person.js',
      'runtime/kinds/kinds.js',
      'rendering/materials/person-skin.js',
    ])
      assert.ok(!loaded.has(new URL(`../${above}`, import.meta.url).href), `${part} loads ${above}`);
  }
});
