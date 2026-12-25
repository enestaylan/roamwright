import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { groupInstances, instanceArrays, putInstance, splitInstanceVariants } from 'roamwright/geometry/builder/instances.js';

// `count` copies of a kind over a grid, each with its own place, size and tint.
function copies(count) {
  const arrays = instanceArrays(count);
  for (let i = 0; i < count; i++) {
    const x = (i % 40) * 3.7 + (i % 7) * 0.31,
      z = Math.floor(i / 40) * 4.3 + (i % 5) * 0.17;
    putInstance(
      arrays,
      i,
      new Matrix4()
        .makeScale(0.8 + (i % 9) * 0.05, 1, 0.8 + (i % 9) * 0.05)
        .makeRotationY(i)
        .setPosition(x, 0, z),
      0.2 + (i % 11) * 0.05,
      0.3 + (i % 13) * 0.05,
      0.4 + (i % 17) * 0.02,
    );
  }
  return arrays;
}
const rowOf = (arrays, i) =>
  `${Array.from(arrays.matrices.subarray(i * 16, i * 16 + 16))} ${Array.from(arrays.colours.subarray(i * 3, i * 3 + 3))}`;

// The model each copy took, by its place, read from buckets and sorted by place, so two orders of one kind compare.
const choicesOf = buckets => {
  const choices = new Map();
  for (const { variant, matrices } of buckets)
    for (let i = 0; i < matrices.length; i += 16) choices.set(`${matrices[i + 12]} ${matrices[i + 14]}`, variant);
  return [...choices].sort();
};

test('copies sorted into models keep every place, size and tint, a bucket to a model, in the copies own order', () => {
  const arrays = copies(300),
    buckets = splitInstanceVariants(arrays, 3, { salt: 7 }),
    rows = new Map(); // each copy's nineteen numbers, to find it again
  for (let i = 0; i < 300; i++) rows.set(rowOf(arrays, i), i);
  assert.deepEqual(
    buckets.map(bucket => bucket.variant),
    [0, 1, 2],
    'a bucket to each model, in the models order',
  );
  let placed = 0;
  for (const bucket of buckets) {
    const count = bucket.matrices.length / 16;
    assert.equal(bucket.colours.length, count * 3, 'a bucket is exact-sized');
    placed += count;
    let last = -1;
    for (let i = 0; i < count; i++) {
      const at = rows.get(rowOf(bucket, i));
      assert.notEqual(at, undefined, 'every bucketed copy is a copy, untouched');
      assert.ok(at > last, 'in the copies own order');
      last = at;
    }
  }
  assert.equal(placed, 300, 'every copy is in a bucket, once');
});

test("a copy's model is its place's, whatever order the copies come in, and a salt sets one kind apart from another", () => {
  const arrays = copies(200),
    turned = instanceArrays(200);
  for (let i = 0; i < 200; i++) {
    const from = (i * 137) % 200;
    turned.matrices.set(arrays.matrices.subarray(from * 16, from * 16 + 16), i * 16);
    turned.colours.set(arrays.colours.subarray(from * 3, from * 3 + 3), i * 3);
  }
  const forward = choicesOf(splitInstanceVariants(arrays, 3, { salt: 7 }));
  assert.deepEqual(forward, choicesOf(splitInstanceVariants(turned, 3, { salt: 7 })), 'the order of the copies changes nothing');
  assert.deepEqual(forward, choicesOf(splitInstanceVariants(arrays, 3, { salt: 7 })), 'the choice repeats');
  assert.notDeepEqual(forward, choicesOf(splitInstanceVariants(arrays, 3, { salt: 9 })), 'another kind chooses apart');
});

test('the models share the copies near enough, and a gathered cell may keep one model for all', () => {
  const arrays = copies(600);
  for (const bucket of splitInstanceVariants(arrays, 3)) {
    const share = bucket.matrices.length / 16 / 600;
    assert.ok(share > 0.27 && share < 0.4, `a model's share ${share} is near a third`);
  }

  const single = splitInstanceVariants(arrays, 1);
  assert.equal(single.length, 1);
  assert.ok(single[0].matrices === arrays.matrices && single[0].colours === arrays.colours, 'one model gives the arrays themselves');

  const few = instanceArrays(2);
  few.matrices.set(arrays.matrices.subarray(0, 32));
  few.colours.set(arrays.colours.subarray(0, 6));
  const gathered = splitInstanceVariants(few, 3, { oneModel: true });
  assert.equal(gathered.length, 1);
  assert.ok(gathered[0].matrices === few.matrices, 'a gathered cell is not copied');
  assert.equal(gathered[0].variant, choicesOf(splitInstanceVariants(few, 3))[0][1], "and takes its first copy's model");
});

test('no copies make no bucket, and a count of models that is not a whole number of one or more is refused', () => {
  assert.deepEqual(splitInstanceVariants(instanceArrays(0), 3), []);
  assert.throws(() => splitInstanceVariants(instanceArrays(4), 0), RangeError);
  assert.throws(() => splitInstanceVariants(instanceArrays(4), 2.5), RangeError);
});

test('copies sorted by where they stand keep their place, size, tint and order', () => {
  const all = copies(500),
    side = x => (x < 60 ? 'west' : 'east'),
    groups = groupInstances(all, side);
  assert.deepEqual([...groups.keys()], ['west', 'east']);
  for (const [name, group] of groups) {
    const expected = Array.from({ length: 500 }, (_, i) => i).filter(i => side(all.matrices[i * 16 + 12]) === name);
    assert.deepEqual(
      expected.map((_, k) => rowOf(group, k)),
      expected.map(i => rowOf(all, i)),
    );
    assert.equal(group.matrices.length, expected.length * 16);
  }
  assert.equal(groupInstances(all, () => null).get(null), all); // nothing to sort, nothing copied
  assert.equal(groupInstances(instanceArrays(0), () => null).size, 0);
});
