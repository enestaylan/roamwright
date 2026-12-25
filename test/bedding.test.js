import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from 'roamwright/geometry/builder/builder.js';
import { bedCanopy, bedLinen, linenCase } from 'roamwright/geometry/props/bedding.js';
import { weld } from 'roamwright/geometry/props/shared-corners.js';

const linen = [0.6, 0.5, 0.4];
function vertices(build) {
  const rows = [];
  build({ raw: (...vertex) => rows.push(vertex) });
  assert.ok(rows.length > 0 && rows.length % 3 === 0);
  assert.ok(rows.every(vertex => vertex.every(Number.isFinite)));
  return rows;
}

test('canopy hangs between its supports and has an underside', () => {
  const rows = vertices(b => bedCanopy(b, { x: 4, y: 3, z: 5, width: 2, length: 2.4, silk: linen }));
  const centre = rows.filter(([x, , z]) => x === 4 && z === 5);
  assert.ok(centre.length && centre.every(([, y]) => y < 3));
  assert.ok(centre.some(v => v[4] < -0.9) && centre.some(v => v[4] > 0.9));
  assert.ok(rows.some(([x, y, z]) => x === 3 && y === 3 && z === 5));
});

test('cushions have a hollow crown and respect the requested orientation', () => {
  const rows = vertices(b => linenCase(b, { x: 0, y: 0, z: 0, width: 1.2, height: 0.25, length: 0.6, tone: linen, yaw: Math.PI / 2 }));
  const max = axis => Math.max(...rows.map(v => v[axis]));
  assert.ok(max(2) > 1.9 * max(0));
  const centre = rows.filter(([x, , z]) => Math.hypot(x, z) < 0.00001);
  assert.ok(Math.max(...centre.map(v => v[1])) < max(1));
});

test('dressing a bed produces repeatable surfaces and the specified number of pillows', () => {
  const opts = { width: 2, length: 2.4, tick: 0.25, cover: 1.8, drop: 0.3, ticking: linen, coverTone: linen, linen };
  const build = pillows => vertices(b => bedLinen(b, 2, 1, 3, { ...opts, pillows }));
  const single = build(1);
  assert.deepEqual(build(1), single);
  assert.ok(build(2).length > single.length);
  assert.ok(single.some(([x, y]) => x > 3 && y < 0.75));
});

test('a welded sheet draws the same triangles from fewer corners, and what is coarser holds fewer still', () => {
  const box = { x: 0, y: 0, z: 0, width: 1.2, height: 0.25, length: 0.6, tone: linen },
    triangles = [];
  linenCase({ raw: (...vertex) => triangles.push(vertex.slice(0, 9)) }, box);
  const welded = new GB();
  linenCase(welded, box);
  const { position, normal, color, index } = welded.parts(false),
    at = i => [position, normal, color].flatMap(array => [...array.slice(3 * i, 3 * i + 3)]);
  assert.equal(index.length, triangles.length);
  assert.ok(position.length / 3 < triangles.length / 3);
  index.forEach((corner, i) => at(corner).forEach((value, k) => assert.ok(Math.abs(value - triangles[i][k]) < 1e-2)));
  const coarse = new GB();
  linenCase(coarse, { ...box, detail: 1 });
  assert.ok(coarse.count < welded.count / 1.5);
});

test('corners that differ in anything are kept apart', () => {
  const builder = new GB(),
    corner = (x, red) => [x, 0, 0, 0, 1, 0, red, 0, 0];
  weld(builder, sheet => [0, 1, 2, 1, 0, 3].forEach(x => sheet.raw(...corner(x, x === 0 ? 1 : 0.5))));
  weld(builder, sheet => [1, 0, 1, 0, 1, 0].forEach(red => sheet.raw(...corner(0, red))));
  assert.equal(builder.count / 3, 4 + 2);
});
