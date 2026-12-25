import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { chainBones, sweepTube } from 'roamwright/geometry/shapes/swept-tube.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { wanderingPath } from 'roamwright/math/plane/wandering-path.js';
import { uniformSpline } from 'roamwright/math/plane/curve.js';

test('the sweep samples rings by distance before height adjustment and retains triangle winding', () => {
  for (const clockwise of [false, true]) {
    const builder = new GeometryBuilder(),
      fractions = [];
    builder.ox = 11;
    builder.oy = 2;
    builder.oz = -7;
    sweepTube(
      builder,
      [
        [0, 0, 0],
        [0, 1, 0],
        [0, 4, 0],
      ],
      {
        sides: 4,
        clockwise,
        color: [1, 0.5, 0.25],
        radius: f => {
          fractions.push(f);
          return 2 - f;
        },
        shade: f => 1 - f,
        centerY: ([, y]) => y + 3,
      },
    );
    const { position, normal, color } = builder.parts(false);
    assert.deepEqual(fractions, [0, 0.25, 1]);
    assert.equal(position.length, 2 * 4 * 6 * 3);
    const a = new Vector3().fromArray(position),
      b = new Vector3().fromArray(position, 3),
      c = new Vector3().fromArray(position, 6);
    assert.ok(a.distanceTo(new Vector3(13, 5, -7)) < 1e-6);
    assert.equal(Math.sign(b.sub(a).cross(c.sub(a)).dot(new Vector3().fromArray(normal))), clockwise ? -1 : 1);
    assert.deepEqual(Array.from(color.slice(0, 6)), [1, 0.5, 0.25, 0.75, 0.375, 0.1875]);
    assert.deepEqual(Array.from(color.slice(-6, -3)), [0, 0, 0]);
  }
});

test('repeated points yield finite unit normals and short paths add no triangles', () => {
  const builder = new GeometryBuilder(),
    options = { sides: 3, color: [1, 1, 1], radius: 1 };
  sweepTube(builder, [], options);
  sweepTube(builder, [[1, 2, 3]], options);
  assert.equal(builder.count, 0);
  sweepTube(
    builder,
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 0, 2],
      [1, -2, 3],
    ],
    options,
  );
  const { normal } = builder.parts(false);
  for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-6);
  assert.throws(() => sweepTube(builder, [], { ...options, sides: 0 }), RangeError);
});

test('a splined tube rings its path smoothly, closes its ends, and skins itself to bones', () => {
  const chain = [];
  const skinned = () => Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
  const builder = skinned(),
    points = [
      [0, 0, 0],
      [0, 1, 1],
      [0, 0, 2],
    ];
  sweepTube(builder, points, {
    color: [0.2, 0.4, 0.6],
    spline: {
      radii: [0.1, 0.2, 0.05],
      bones: (u, out) => {
        chain.push(u);
        out[0] = 1;
        out[1] = 2;
        out[2] = u;
      },
      tint: () => 0.5,
    },
  });
  // two spans of three rings, and three rings to a cap at either end: eight sides to each, and six vertices to a side. The
  // builder keeps positions as single-precision floats, so places are checked to a millionth of a metre
  const { position, normal, color, skinIndex, skinWeight } = builder.parts(false),
    sides = 8;
  assert.equal(position.length / 3, 12 * sides * 6);
  assert.equal(sides, 8, 'eight sides to a ring when none is given');
  const ring = r =>
    Array.from({ length: sides }, (_, j) =>
      Array.from(position.subarray((r * sides + (j % sides)) * 3, (r * sides + (j % sides)) * 3 + 3)),
    );
  // six vertices to a side of a band: its near ring, its far, and both again (two triangles), each band from one ring to the next
  const band = b =>
    Array.from({ length: sides * 6 }, (_, v) => Array.from(position.subarray((b * sides * 6 + v) * 3, (b * sides * 6 + v) * 3 + 3)));
  // the first band closes to a point a radius back along the path from the first point
  const tip = band(0);
  for (let j = 0; j < sides; j++) assert.deepEqual(tip[j * 6], tip[0], `side ${j} of the first band starts at the tip`);
  assert.ok(Math.abs(Math.hypot(...tip[0]) - 0.1) < 1e-6);
  // the band over the middle point: its far ring stands a radius from the middle on every side
  const middle = band(5);
  for (let j = 0; j < sides; j++)
    for (const v of [1, 2, 5])
      assert.ok(Math.abs(Math.hypot(middle[j * 6 + v][0], middle[j * 6 + v][1] - 1, middle[j * 6 + v][2] - 1) - 0.2) < 1e-6);
  // and its near ring two thirds of the way to it, where the spline puts it, as wide as the spline says there
  const twoThirds = 2 / 3,
    onPath = [0, 0.5 * (twoThirds + 4 * twoThirds ** 2 - 3 * twoThirds ** 3), 0.5 * (twoThirds + 2 * twoThirds ** 2 - twoThirds ** 3)],
    width = uniformSpline(0.1, 0.1, 0.2, 0.05, twoThirds);
  assert.ok(Math.abs(onPath[2] - 0.63) < 0.01, 'the spline bows beyond the straight line');
  for (let j = 0; j < sides; j++)
    for (const v of [0, 3, 4])
      assert.ok(
        Math.abs(Math.hypot(middle[j * 6 + v][0] - onPath[0], middle[j * 6 + v][1] - onPath[1], middle[j * 6 + v][2] - onPath[2]) - width) <
          1e-6,
      );
  for (let v = 0; v < position.length / 3; v++)
    assert.ok(Math.abs(Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]) - 1) < 1e-6, `normal ${v} is unit`);
  assert.deepEqual(
    Array.from(color.subarray(0, 3), value => +value.toFixed(6)),
    [0.1, 0.2, 0.3],
    'the tint halves the colour',
  );
  // every vertex follows two bones, the first one's share rising with the ring's place along the tube
  assert.equal(chain.length, 576);
  for (let b = 0; b < 12; b++)
    for (let j = 0; j < sides; j++)
      for (const [v, ring] of [0, 3, 4].map(v => [v, b]).concat([1, 2, 5].map(v => [v, b + 1]))) {
        const at = (b * sides * 6 + j * 6 + v) * 4;
        assert.deepEqual(Array.from(skinIndex.subarray(at, at + 4)), [1, 2, 0, 0]);
        const share = Math.round((Math.min(6, Math.max(0, ring - 3)) / 6) * 255);
        assert.deepEqual([skinWeight[at], skinWeight[at + 1]], [share, 255 - share]);
      }
});

test('a splined tube takes its caps, its rings, its flattened section and its one bone as they are given', () => {
  const skinned = () => Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
  const open = skinned();
  open.bone = 4;
  sweepTube(
    open,
    [
      [0, 0, 0],
      [0, 0, 2],
    ],
    { sides: 6, color: [1, 1, 1], spline: { radii: [0.5, 0.5], rings: 1, caps: [0, 0], flat: 2 } },
  );
  // one ring to the span, no caps: two rings
  const { position, skinIndex, skinWeight } = open.parts(false);
  assert.equal(position.length / 3, 6 * 6);
  const wide = Math.hypot(position[0], position[1], position[2]);
  assert.ok(Math.abs(wide - 1) < 1e-6, 'twice as wide across the path as it is deep along it');
  for (let v = 0; v < position.length / 3; v++) {
    assert.deepEqual(Array.from(skinIndex.subarray(v * 4, v * 4 + 4)), [4, 4, 0, 0], "the builder's own bone");
    assert.equal(skinWeight[v * 4], 255);
  }
  // with no skin on the builder, the tube is plain geometry
  const plain = new GeometryBuilder();
  sweepTube(
    plain,
    [
      [0, 0, 0],
      [1, 0, 0],
    ],
    { sides: 4, color: [0.5, 0.5, 0.5], spline: { radii: [0.2, 0.1] } },
  );
  const parts = plain.parts(false);
  assert.equal(parts.skinIndex, undefined);
  // three rings to a span and both caps by default: 3 + 1 + 3 + 3 = ten rings
  assert.equal(parts.position.length / 3, 9 * 4 * 6);
  sweepTube(plain, [[0, 0, 0]], { sides: 4, color: [1, 1, 1], spline: { radii: [0.1] } });
  assert.equal(plain.count, 9 * 4 * 6 * 3, 'a single point makes no tube');
});

test('a seeded wandering path takes full steps and consumes three draws per step', () => {
  const start = [2, 3, 4],
    heading = [0, 1, 0];
  const draw = mulberry32(17),
    ref = mulberry32(17);
  const opts = { step: 0.75, curl: 0.3, verticalScale: 0.5, persistence: 0.4, pull: [0.05, 0, 0] };
  const path = wanderingPath(draw, start, heading, 2, opts);
  assert.deepEqual(path, wanderingPath(mulberry32(17), start, heading, 2, opts));
  assert.notEqual(path[0], start);
  assert.deepEqual(path[0], start);
  assert.equal(path.length, 4);
  for (let i = 1; i < path.length; i++) {
    const distance = new Vector3(...path[i]).distanceTo(new Vector3(...path[i - 1]));
    assert.ok(Math.abs(distance - opts.step) < 1e-12);
    ref();
    ref();
    ref();
  }
  assert.equal(draw(), ref());
  assert.throws(() => wanderingPath(draw, start, heading, 2, { ...opts, step: 0 }), RangeError);
});

test('chain bones give each span its own bone and share it with the neighbour near a joint', () => {
  const bones = chainBones([4, 7, 9]),
    out = [0, 0, 0];
  bones(0.5, out); // the middle of the second span: its own bone alone
  assert.deepEqual(out, [7, 9, 1]);
  bones(1 / 3, out); // exactly at the joint between the first two spans: half and half
  assert.deepEqual(out, [7, 4, 0.5]);
  bones(1, out); // the far end stays on the last span's bone
  assert.equal(out[0], 9);
  assert.ok(out[2] > 0.5 && out[2] <= 1);
});
