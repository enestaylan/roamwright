import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, membrane } from '../index.js';

const skinned = () => Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [] });
const flat = [
  [
    [0, 0, 0],
    [1, 0, 0],
  ],
  [
    [0, 1, 0],
    [1, 1, 0],
  ],
];

test('a membrane emits front and reversed back faces with grid normals and one explicit bone', () => {
  const builder = skinned();
  membrane(builder, flat, [0.4, 0.3, 0.2], [0.2, 0.15, 0.1], { bone: 7 });
  const parts = builder.parts(false);
  assert.equal(parts.position.length / 3, 12, 'two triangles on each face');
  assert.deepEqual(Array.from(parts.normal.slice(0, 3)), [0, 0, -1]);
  assert.deepEqual(Array.from(parts.normal.slice(18, 21)), [-0, -0, 1]);
  assert.deepEqual(Array.from(parts.color.slice(0, 3)), [0.4000000059604645, 0.30000001192092896, 0.20000000298023224]);
  assert.deepEqual(Array.from(parts.color.slice(18, 21)), [0.20000000298023224, 0.15000000596046448, 0.10000000149011612]);
  for (let vertex = 0; vertex < 12; vertex++) {
    assert.deepEqual(Array.from(parts.skinIndex.subarray(vertex * 4, vertex * 4 + 2)), [7, 7]);
    assert.equal(parts.skinWeight[vertex * 4], 255);
  }

  const single = new GeometryBuilder();
  single.bone = 4;
  membrane(single, flat, [0.4, 0.3, 0.2], null);
  assert.equal(single.count / 3, 6, 'a null underside leaves one face');
});

test('tint and a second colour are sampled per point, and callback bones keep their weights', () => {
  const builder = skinned(),
    calls = [];
  membrane(builder, flat, [0.2, 0.4, 0.6], [0.1, 0.2, 0.3], {
    tint: () => 0.5,
    color2: [0.6, 0.2, 0.1],
    mix: () => 0.25,
    bones: (row, column, out) => {
      calls.push([row, column]);
      out[0] = row + 2;
      out[1] = column + 8;
      out[2] = 0.75;
    },
  });
  const parts = builder.parts(false);
  assert.equal(calls.length, 12, 'the bone callback runs in vertex emission order');
  assert.deepEqual(calls.slice(0, 6), [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [0, 1],
  ]);
  const color = Array.from(parts.color.slice(0, 3));
  assert.ok(Math.abs(color[0] - 0.15) < 1e-7);
  assert.ok(Math.abs(color[1] - 0.175) < 1e-7);
  assert.ok(Math.abs(color[2] - 0.2375) < 1e-7);
  assert.deepEqual(Array.from(parts.skinIndex.slice(0, 2)), [2, 8]);
  assert.equal(parts.skinWeight[0], 191);
  assert.equal(parts.skinWeight[1], 64);
});

test('degenerate neighbourhoods keep finite zero normals', () => {
  const builder = new GeometryBuilder();
  membrane(
    builder,
    [
      [
        [1, 2, 3],
        [1, 2, 3],
      ],
      [
        [1, 2, 3],
        [1, 2, 3],
      ],
    ],
    [1, 1, 1],
    [0.5, 0.5, 0.5],
  );
  const { normal } = builder.parts(false);
  assert.equal(normal.length, 36);
  assert.ok(normal.every(value => value === 0));
});
