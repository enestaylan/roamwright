/** The rooms of premises-uses.js, and what they need of `furnishRoom`: things in one line, and words for one alone. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { PREMISES_USES } from '../geometry/rooms/premises-uses.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const furnished = (use, wide, deep, more) => furnishRoom(startRoom('room', { x: 0, z: 0 }), use, { wide, deep, ...more }).placed;
const count = (placed, name) => placed.filter(({ thing }) => thing === name).length;

test('a larger room of each use holds more, or the same with more room about it', () => {
  for (const use of Object.keys(PREMISES_USES)) {
    const [small, large] = [furnished(use, 6, 5), furnished(use, 14, 11)];
    assert.ok(large.length >= small.length, use);
    assert.ok(
      large.every(({ x, z }) => Math.abs(x) < 7.001 && Math.abs(z) < 5.501),
      use,
    );
  }
});

test('what stands next stays in one line, side by side, on every wall and in every room', () => {
  const line = [
    { thing: 'warmCounter', against: 'back', along: 0.1, off: 1 },
    { thing: 'coldCounter', next: 0, least: 60 },
    { thing: 'plainCounter', next: 0.2 },
  ];
  for (const against of ['back', 'left', 'right', 'front'])
    for (const [wide, deep, many] of [
      [8, 7, 2],
      [14, 12, 3],
    ]) {
      const placed = furnished([{ ...line[0], against }, ...line.slice(1)], wide, deep);
      assert.equal(placed.length, many, 'what a small room has not leaves no gap');
      const [first, last] = [placed[0], placed.at(-1)],
        apart = Math.hypot(last.x - first.x, last.z - first.z);
      assert.ok(Math.abs(apart - (many === 3 ? 4.6 : 2.2)) < 0.001, `${against}: ${apart}`);
      assert.ok(placed.every(({ yaw }) => yaw === first.yaw));
    }
});

test('a line that is at its wall leaves the rest out, and nothing stands next to nothing', () => {
  assert.equal(
    furnished(
      [
        { thing: 'warmCounter', against: 'back', along: 1 },
        { thing: 'coldCounter', next: 0 },
      ],
      5,
      5,
    ).length,
    1,
  );
  assert.equal(furnished([{ thing: 'coldCounter', next: 0 }], 5, 5).length, 0);
});

test('one thing may be told words of its own, and takes the room of them', () => {
  const stoves = told =>
    furnished(
      [
        { thing: 'stove', against: 'back', along: 0, told },
        { thing: 'stove', next: 0 },
      ],
      9,
      5,
    );
  assert.ok(Math.abs(stoves({ wide: 3 })[1].x - stoves()[1].x - 1.4) < 0.001);
});

test('who works in the laboratory looks at the board, and the board hangs in the middle of the wall before them', () => {
  const placed = furnished('electronicsLab', 12, 11, { doors: [[5, 5.5]] }),
    board = placed.find(({ thing }) => thing === 'whiteboard');
  assert.ok(Math.abs(board.x) < 0.01 && board.z < -5);
  const stools = placed.filter(({ thing }) => thing === 'highStool');
  assert.ok(
    stools.length > 12 && stools.every(({ yaw }) => Math.cos(yaw) < -0.9),
    'pushed back a little askew, and still before the board',
  );
  assert.equal(count(placed, 'oscilloscope') * 2 + count(placed, 'solderStation') * 2, stools.length);
});

test('a shop of machines has room to walk about each of them, and nothing stands in another', () => {
  for (const [wide, deep, lathes] of [
    [7, 6, 1],
    [14, 9, 4],
  ]) {
    const placed = furnished('machineShop', wide, deep, { doors: [[0, deep / 2]] });
    assert.ok(count(placed, 'turningLathe') >= lathes, `${count(placed, 'turningLathe')} lathes in ${wide} m by ${deep}`);
    assert.ok(count(placed, 'uprightMill') >= 1 && count(placed, 'viceBench') >= 1);
    const heavy = placed.filter(({ thing }) => ['turningLathe', 'uprightMill', 'bandSaw', 'columnDrill', 'postGrinder'].includes(thing));
    for (const [i, one] of heavy.entries())
      for (const other of heavy.slice(i + 1))
        assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 0.7, `${one.thing} and ${other.thing}`);
  }
});

test('a deeper office keeps every swivel chair facing a desk within reach', () => {
  for (const deep of [3.6, 5, 7, 9]) {
    const placed = furnished('office', 6, deep),
      desks = placed.filter(({ thing }) => thing === 'officeDesk'),
      chairs = placed.filter(({ thing }) => thing === 'swivelChair');
    assert.ok(desks.length > 0);
    assert.equal(chairs.length, desks.length);
    for (const { x, z, yaw } of chairs) {
      const reach = [x + 0.45 * Math.sin(yaw), z + 0.45 * Math.cos(yaw)];
      assert.ok(
        desks.some(desk => Math.abs(desk.x - reach[0]) < 0.2 && Math.abs(desk.z - reach[1]) < 0.4),
        `desk in ${deep} m office`,
      );
    }
  }
});

test('what a desk bears stands on the desk, and not on the drawers under it', () => {
  const placed = furnished('office', 6, 5),
    [desk, phone] = ['officeDesk', 'deskPhone'].map(name => placed.find(({ thing }) => thing === name)),
    [x, y] = phone.joints.phone.top.at.elements.slice(12);
  assert.ok(Math.abs(Math.abs(x - desk.x) - 0.72 * 0.8) < 0.01, `${x} is where its row says`);
  assert.ok(y > desk.joints.top.top.at.elements[13], `${y} is over the desk`);
});

test('seats stand as far under their table as a row says', () => {
  const out = tuck => {
    const placed = furnished(
        [{ thing: 'table', along: [0.5, 0.5], seats: 'armchair', sides: 1, many: 1, ...(tuck !== undefined && { tuck }) }],
        6,
        6,
      ),
      [table, seat] = ['table', 'armchair'].map(name => placed.find(({ thing }) => thing === name));
    return Math.hypot(seat.x - table.x, seat.z - table.z);
  };
  assert.ok(Math.abs(out() - out(0.1) - 0.22) < 1e-6);
});
