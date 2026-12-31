/** The bedrooms of a residence along their corridor, and a shut house opened with rooms. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { residenceDressing } from '../geometry/premises/residence-dressing.js';
import { bedroomsAlong, linesBetween, openShell } from '../geometry/premises/residence-floor.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { leavesAt, shellPlan } from '../geometry/premises/shell-plan.js';

const DOOR = [0, 1],
  MIDDLES = [1.5, 4.5, 7.5, 10.5],
  shell = shellPlan({
    ...{ name: 'Hostel', at: [0, 0], turn: 0, y: 0, outline: [[0, 0], [0, 7], [12, 7], [12, 0]] },
    front: { wall: { surface: 'render' }, windows: null },
    fronts: [{ near: [6, 7], windows: { at: MIDDLES.map(at => ({ at })), width: 1, sill: 0.9, head: 2.1 } }],
    doors: [DOOR],
    storeys: [{ height: 3 }, { height: 3 }],
    around: { things: [leavesAt([-0.1, 1, -Math.PI / 2]), leavesAt([6, 7.1, 0])] },
  }), // prettier-ignore
  lines = linesBetween(MIDDLES, 0, 12),
  rowOf = first => bedroomsAlong({ along: 'x', lines, window: 7, walk: 2.4, to: 'way', first }),
  floor = (first, doors) => ({ cut: 'z', at: [2.4], parts: [{ name: 'way', doors }, { cut: 'x', at: lines.slice(1, -1), parts: rowOf(first) }] }); // prettier-ignore

test('walls stand midway between windows, whatever their order', () => {
  assert.deepEqual(lines, [0, 3, 6, 9, 12]);
  assert.deepEqual(linesBetween([9, 2, 20], 0, 12), [0, 5.5, 12]);
});

test('no two rooms side by side are alike, and every one is furnished with its door free', () => {
  const plan = openShell(
      shell,
      { 0: { rooms: floor(101, [{ at: DOOR }]) } },
      { style: { dressing: residenceDressing({ notices: ['Quiet\nplease'] }) } },
    ),
    building = readBuilding(plan),
    seen = new Set();
  let rooms = 0;
  for (const cell of building.cells)
    for (const room of cell.rooms.filter(({ name }) => /^10\d$/.test(name))) {
      const { fits, missing } = fitRoom(building, room, buildCell(building, cell).floors.get(room.id), { isMarked: true });
      assert.deepEqual(missing, [], room.name);
      const names = fits.flatMap(({ marks }) => marks.map(({ name }) => name));
      assert.ok(names.includes('drawerBed') && names.includes('curtain'), `${room.name}: ${names}`);
      seen.add(names.join());
      rooms++;
    }
  assert.equal(rooms, 4);
  assert.ok(seen.size > 1);
});

test('a house keeps its fronts when it is opened, and loses only the leaves painted into the door that is real now', () => {
  const plan = openShell(shell, { 0: { rooms: floor(101, [{ at: DOOR }]) } });
  assert.deepEqual(plan.fronts, shell.fronts);
  assert.equal(plan.around.things.length, 1);
  assert.equal(shell.around.things.length, 2);
  const { doors } = readBuilding(plan);
  assert.ok(doors.every(({ barred }) => !barred));
  assert.equal(plan.storeys.at(-1), plan.storeys[2]);
  assert.equal(plan.storeys[2].rooms.name, 'rooms');
});
