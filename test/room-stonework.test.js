import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoomStonework } from '../index.js';
import { lightReaching } from '../geometry/rooms/room-flames.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const ORIGIN = { x: -20, z: 35 },
  cut = createRoomStonework({ stone: 0xc8b090, dust: 0xffffff });

// The vertices each surface of a room gains from `build`, in the room's own frame.
function built(build) {
  const room = startRoom('test', ORIGIN);
  build(room);
  const points = {};
  for (const [surface, { p }] of Object.entries(room.B)) {
    points[surface] = [];
    for (let i = 0; i < p.length; i += 3) points[surface].push([p[i] - ORIGIN.x, p[i + 1], p[i + 2] - ORIGIN.z]);
    assert.ok(points[surface].flat().every(Number.isFinite), surface);
  }
  return { room, points };
}
const span = (rows, axis) => [Math.min(...rows.map(row => row[axis])), Math.max(...rows.map(row => row[axis]))],
  WALL = { x: 0, z: 0, yaw: 0, width: 2, height: 3, past: 3, top: 4.5, thick: 0.6 };

test('an arched wall is as high and wide as asked, with its arch open and its sides barred', () => {
  const { room, points } = built(R => cut.archedWall(R, WALL)),
    { stone } = points,
    [left, right] = span(stone, 0);
  assert.ok(Math.abs(right - 4) < 0.05 && Math.abs(left + 4) < 0.05);
  assert.ok(Math.abs(span(stone, 1)[1] - 4.5) < 0.05);
  assert.ok(
    stone.every(([x, y]) => Math.abs(x) > 0.95 || y > 2),
    'nothing stands in the way through',
  );
  assert.equal(room.solid.length, 2);
  assert.ok(room.solid.every(({ x }) => Math.abs(x - ORIGIN.x) > 1));
});

test('the wall turns, and its ring stands as proud as asked', () => {
  const flat = span(built(R => cut.archedWall(R, { ...WALL, proud: 0 })).points.stone, 2)[1],
    proud = span(built(R => cut.archedWall(R, { ...WALL, proud: 0.5 })).points.stone, 2)[1],
    turned = built(R => cut.archedWall(R, { ...WALL, yaw: Math.PI / 2 })).points.stone;
  assert.ok(proud > flat + 0.4);
  assert.ok(Math.abs(span(turned, 2)[1] - 4) < 0.05);
});

test('a sheet faces whoever it is cut for, and is open where its hole is', () => {
  const at = (u, v) => [4 * u - 2, 4 * v, 0],
    sheet = options => built(R => cut.stoneSheet(R, 8, 8, at, { toward: [0, 2, 5], ...options })).points.rock,
    facing = rows => {
      const [a, b, c] = rows;
      return Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    };
  assert.equal(facing(sheet({})), 1);
  assert.equal(facing(sheet({ toward: [0, 2, -5] })), -1);
  const holed = sheet({ hole: [0.25, 0.75, 0.25, 0.75] });
  assert.equal(holed.length, sheet({}).length * 0.75);
  for (let i = 0; i < holed.length; i += 3) {
    const x = (holed[i][0] + holed[i + 1][0] + holed[i + 2][0]) / 3,
      y = (holed[i][1] + holed[i + 1][1] + holed[i + 2][1]) / 3;
    assert.ok(Math.abs(x) > 1 || Math.abs(y - 2) > 1);
  }
});

test('the stone has its own colour, paler where dust lies', () => {
  const mean = dusty => {
    let sum = 0;
    for (let i = 0; i < 200; i++) sum += cut.stoneTone(i * 1.7, i * 0.3, i * 0.9, dusty)[2];
    return sum / 200;
  };
  assert.ok(mean(1) > mean(0) * 1.2);
  const [red, , blue] = cut.stoneTone(3, 1, 4);
  assert.ok(red > blue, 'a warm stone');
});

test('a heap lies on its floor within its reach', () => {
  const { stone } = built(R => cut.dustHeap(R, { x: 1, z: 1, r: 2, high: 0.8, seed: 4, floor: 2 })).points;
  assert.ok(span(stone, 1)[0] >= 1.97 && span(stone, 1)[1] < 3.1);
  assert.ok(stone.every(([x, , z]) => Math.hypot(x - 1, z - 1) <= 2.41));
});

test('plates bear other signs by their seed and are as big as asked', () => {
  const plate = seed => built(R => cut.etchedPlate(R, { x: 0, y: 2, z: 0, yaw: 0, seed, wide: 2, high: 1 })).points.plaster;
  assert.notDeepEqual(plate(1), plate(2));
  const [left, right] = span(plate(1), 0);
  assert.ok(Math.abs(left + 1) < 1e-6 && Math.abs(right - 1) < 1e-6);
});

test('light asked for by its reach grows with the way it has to go', () => {
  const room = startRoom('test', ORIGIN);
  lightReaching(room, [1, 2, 3], { far: 2, light: 1 });
  lightReaching(room, [1, 2, 3], { far: 10, light: 1, range: 12 });
  const [near, far] = room.lamps;
  assert.ok(far.power > 10 * near.power);
  assert.deepEqual([near.range, far.range], [4.8, 12]);
  assert.equal(near.x, ORIGIN.x + 1);
});
