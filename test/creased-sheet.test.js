import assert from 'node:assert/strict';
import test from 'node:test';
import { creasedSheet } from 'roamwright/geometry/shapes/creased-sheet.js';
test('creased grids preserve face normals, winding, seam triangles and upward tint', () => {
  const rows = [
    [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 2],
    ],
    [
      [1, 0, 0],
      [1, 0, 1],
      [1, 1, 2],
    ],
  ];
  const colors = rows.map(row => row.map(() => [0.1, 0.2, 0.3]));
  function build(options) {
    const values = [];
    creasedSheet({ raw: (...v) => values.push(v) }, rows, colors, options);
    return values;
  }
  const hard = build({ crease: 1 }),
    soft = build({ crease: -1 });
  assert.equal(hard.length, 12);
  assert.deepEqual(hard[1].slice(3, 6), [0, 1, 0]);
  assert.ok(soft[1][5] < 0);
  const back = build({ inside: true, crease: 1 });
  assert.ok(back[1][4] < 0);
  const tinted = build({ tint: [1, 1, 1], slopeFrom: 0.1, slopeTo: 0.8, crease: 1 });
  assert.deepEqual(tinted[0].slice(6), [1, 1, 1]);
  assert.equal(build({ wrap: true }).length, 18);
});
test('a sheet shaped a band of columns at a time comes out as the whole sheet', () => {
  const rows = Array.from({ length: 5 }, (_, j) => Array.from({ length: 9 }, (_, i) => [Math.sin(i * 0.7 + j), j * 0.3, i + Math.cos(j)]));
  const tones = rows.map(row => row.map(([x, y]) => [0.2 + x * 0.1, 0.3 + y * 0.1, 0.4]));
  const build = (options, band = 0, columns = null) => {
    // a closed sheet has one cell more than it has gaps between its columns: the seam
    const segments = options.wrap ? 9 : 8,
      values = [];
    const builder = { raw: (...v) => values.push(v) };
    if (band)
      for (let from = 0; from < segments; from += band)
        creasedSheet(builder, rows, tones, { ...options, columns: [from, Math.min(from + band, segments)] });
    else creasedSheet(builder, rows, tones, columns ? { ...options, columns } : options);
    return values;
  };
  const sorted = values => values.map(v => v.join()).sort();
  for (const options of [
    { crease: 0.55, tint: [0.5, 0.5, 0.5], slopeFrom: 0.6, slopeTo: 0.86 },
    { wrap: true, inside: true, crease: 0.8 },
    { crease: 0.3 },
  ]) {
    const whole = build(options),
      perCell = whole.length / (options.wrap ? 9 : 8);
    // the whole range is the whole sheet, corner for corner and in order
    assert.deepEqual(build(options, 0, [0, options.wrap ? 9 : 8]), whole);
    // band by band, the corners are the same down to their normals (a band's edge is shaded from the whole sheet), only in
    // another order
    assert.deepEqual(sorted(build(options, 3)), sorted(whole));
    assert.deepEqual(sorted(build(options, 1)), sorted(whole));
    // a band on its own is the whole sheet's corners of those cells
    const band = build(options, 0, [2, 5]),
      every = new Set(sorted(whole));
    assert.equal(band.length, perCell * 3);
    assert.ok(band.every(v => every.has(v.join())));
  }
});
