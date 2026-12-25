import assert from 'node:assert/strict';
import test from 'node:test';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';

const kit = createRoomKit(),
  ORIGIN = { x: 40, z: -60 };

// The vertices each surface of a room gains from `build`, in the room's own frame.
function built(build) {
  const R = kit.startRoom('test', ORIGIN);
  build(R);
  const points = {};
  for (const [surface, builder] of Object.entries(R.B)) {
    const { p } = builder;
    points[surface] = [];
    for (let i = 0; i < p.length; i += 3) points[surface].push([p[i] - ORIGIN.x, p[i + 1], p[i + 2] - ORIGIN.z]);
    assert.ok(points[surface].flat().every(Number.isFinite), surface);
  }
  return { R, points, all: Object.values(points).flat() };
}
const span = (rows, axis) => [Math.min(...rows.map(v => v[axis])), Math.max(...rows.map(v => v[axis]))];

test('a coverlet rises over the body and lies on the bed beside it', () => {
  const { all } = built(R => kit.coverlet(R, 0, 0.6, 0, { yaw: Math.PI / 2, length: 1.3, width: 0.8, high: 0.25 }));
  const [x0, x1] = span(all, 0),
    [z0, z1] = span(all, 2),
    [low, high] = span(all, 1);
  assert.ok(x0 > -0.05 && x1 > 1.25 && x1 < 1.35, 'the feet lie the way it is turned');
  assert.ok(z1 - z0 > 0.78 && z1 - z0 < 0.82);
  assert.ok(low >= 0.6 && high > 0.8 && high < 0.96);
  assert.ok(
    all.filter(([, , z]) => Math.abs(z) > 0.36).every(([, y]) => y < 0.66),
    'slack at the sides',
  );
});

test('every corner of a dropped cloth says which way it looks, its middle too', () => {
  const { R } = built(room => furnish(room, 'droppedCloth', { seed: 1 })),
    { normal } = R.B.cloth.parts(false);
  assert.ok(normal.length);
  for (let i = 0; i < normal.length; i += 3) assert.ok(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) > 0.9, `corner ${i / 3}`);
});

test('a dropped garment is highest inside its hem and differs by its seed', () => {
  const one = built(R => furnish(R, 'droppedCloth', { seed: 1 })).all,
    two = built(R => furnish(R, 'droppedCloth', { seed: 2 })).all;
  assert.notDeepEqual(one, two);
  for (const rows of [one, two]) {
    const top = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
    assert.ok(top[1] > 0.05 && top[1] < 0.16);
    assert.ok(Math.hypot(top[0] / 0.45, top[2] / 0.35) < 0.7);
    assert.ok(span(rows, 1)[0] >= 0);
  }
});

test('an open chest bars the way and holds its clothes under its lid', () => {
  const { R, points } = built(R => furnish(R, 'openChest', { x: 1, z: 2, high: 0.5 }));
  assert.equal(R.solid.length, 1);
  assert.ok(span(points.wood, 1)[1] > 0.95, 'the lid stands up');
  assert.ok(span(points.wood, 2)[0] < 2 - 0.29, 'and leans to the back');
  const [low, high] = span(points.cloth, 1);
  assert.ok(low > 0 && high > 0.5 && high < 0.75, 'and stand a little over its edge');
});

test('a laid crossbow points the way it is turned, and takes a shot', () => {
  const along = built(R => kit.laidCrossbow(R, 0, 0.8, 0, { long: 0.9, wide: 0.8 })),
    across = built(R => kit.laidCrossbow(R, 0, 0.8, 0, { long: 0.9, wide: 0.8, yaw: Math.PI / 2 })),
    wide = (rows, axis) => span(rows, axis)[1] - span(rows, axis)[0];
  assert.ok(wide(along.points.wood, 2) > 0.8 && wide(across.points.wood, 0) > 0.8);
  assert.ok(wide(along.points.metal, 0) > 0.7 && wide(along.points.metal, 0) < 0.85);
  assert.ok(along.all.every(([, y]) => y >= 0.79 && y < 1));
  const loaded = built(R => kit.laidCrossbow(R, 0, 0.8, 0, { shot: 0x996644 }));
  assert.ok(loaded.points.cloth.length > along.points.cloth.length);
});
