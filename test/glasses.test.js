import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { face } from '../geometry/people/face-part.js';
import { headForm } from '../geometry/people/head-form.js';
import { seatsOf } from '../geometry/people/head-seats.js';
import { glasses, lensOutline } from '../geometry/people/glasses-part.js';

function made(told) {
  const into = { frame: new GeometryBuilder(), metal: new GeometryBuilder(), lens: new GeometryBuilder() },
    joints = glasses(into, told),
    of = name => (into[name].count ? into[name].build(false) : null);
  return { joints, frame: of('frame'), metal: of('metal'), lens: of('lens') };
}
const span = (geometry, axis) => {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  return max[axis] - min[axis];
};
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at);

test('glasses are as broad as their lenses, bridge and rims, and both halves are alike', () => {
  const told = { lens: [0.05, 0.04], bridge: 0.018, rim: 0.003, heavy: 0, wrap: 0, taper: 0 },
    { lens, frame, joints } = made(told);
  assert.ok(Math.abs(span(lens, 'x') - (2 * 0.05 + 0.018 + 2 * 0.003)) < 0.002, `the lenses reach over ${span(lens, 'x')} m`);
  frame.computeBoundingBox();
  assert.ok(Math.abs(frame.boundingBox.min.x + frame.boundingBox.max.x) < 1e-4);
  const [right, left] = joints.lenses.map(placeOf);
  assert.ok(Math.abs(right.x + left.x) < 1e-9 && left.x > 0);
});

test('every skin of them faces outward', () => {
  const { frame } = made({}),
    { position, normal } = frame.attributes,
    index = frame.index.array,
    [a, b, c, n] = [0, 1, 2, 3].map(() => new Vector3());
  let inward = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(position, index[i]);
    b.fromBufferAttribute(position, index[i + 1]).sub(a);
    c.fromBufferAttribute(position, index[i + 2]).sub(a);
    n.fromBufferAttribute(normal, index[i]);
    if (b.cross(c).lengthSq() > 1e-16 && b.dot(n) < 0) inward++;
  }
  assert.ok(inward / (index.length / 3) < 0.01, `${inward} of ${index.length / 3} triangles are inside out`);
});

test('one outline is round, straight above or square by its numbers alone', () => {
  const own = { lens: [2, 2], raise: 0, taper: 0 },
    corner = (more, up = 1) => Math.hypot(...lensOutline((up * Math.PI) / 4, { ...own, ...more }));
  assert.ok(Math.abs(corner({ square: 0, flat: 0 }) - 1) < 1e-9);
  assert.ok(corner({ square: 1, flat: 0 }) > 1.2);
  assert.ok(corner({ square: 0.3, flat: 0.6 }) > corner({ square: 0.3, flat: 0.6 }, -1));
});

test('they stand on the bridge of a nose, and their arms reach its ears', () => {
  const { bridge } = face(new GeometryBuilder(), { seed: 3 }),
    { joints } = made({ fits: bridge });
  for (const tip of joints.tips) assert.ok(placeOf(tip).z < bridge.ears[2] - 0.01, 'an arm ends before its ear');
  const wide = made({ fits: { ears: [0.09, 0, -0.1] } }).joints;
  assert.ok(placeOf(wide.tips[1]).x > placeOf(joints.tips[1]).x);
});

test('farther off they have fewer triangles, and a word they do not know is refused', () => {
  const count = detail => made({ detail }).frame.index.count;
  assert.ok(count(1) < count(0) * 0.5 && count(2) < count(1));
  assert.throws(() => made({ lense: 1 }), /Did you mean "lens/);
});

test('behind the ear an arm goes down along the skull and stays outside of it', () => {
  const { ear, behind, tip } = seatsOf();
  assert.ok(ear[1] > behind[1] && behind[1] > tip[1] && ear[2] > behind[2]);
  assert.ok(headForm.distance(...tip) > 0);
  const from = [0.075, 0.02, -0.1],
    hook = [
      [0.074, 0.005, -0.115],
      [0.07, -0.02, -0.119],
    ],
    { joints } = made({ fits: { ears: from, hook } });
  assert.ok(placeOf(joints.tips[1]).distanceTo(new Vector3(...hook[1])) < 1e-6);
});

test('a lens that is not square at all is round, whatever else is said of one', () => {
  for (let i = 0; i < 24; i++) {
    const [x, y] = lensOutline((i / 24) * Math.PI * 2, { lens: [0.046, 0.046], square: 0, flat: 0.25, raise: 0, taper: 0 });
    assert.ok(Math.abs(Math.hypot(x, y) - 0.023) < 1e-6);
  }
});
