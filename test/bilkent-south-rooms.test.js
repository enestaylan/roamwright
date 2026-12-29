// The teaching directory gives numbers and uses, without seat counts or positions on the plan.
import assert from 'node:assert/strict';
import test from 'node:test';
import fa from '../examples/bilkent/buildings/fa.js';
import { SOUTH_INDOORS } from '../examples/bilkent/life/indoors-south.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { dressRoom, signsOf } from '../geometry/premises/room-dressing.js';

test('the nine FA plates lead to teaching rooms with their own schedules', () => {
  const building = readBuilding(fa),
    plates = signsOf(building),
    directory = new Map();
  for (const [id, sign] of plates) {
    const { name, storey, told } = building.rooms[id];
    assert.equal(storey, Number(sign[3]));
    assert.equal(told.doors[0].sign, sign);
    assert.ok(
      SOUTH_INDOORS.fa.some(row => row.storey === storey && row.room === name),
      sign,
    );
    directory.set(sign, told.use);
  }
  assert.equal(plates.size, 9);
  assert.deepEqual([...directory.keys()].sort(), [
    'FA-118',
    'FA-122',
    'FA-213',
    'FA-214',
    'FA-217',
    'FA-220',
    'FA-313',
    'FA-314',
    'FA-317',
  ]);
  assert.equal(directory.get('FA-213'), 'computerRoom');
  assert.equal(directory.get('FA-313'), 'classroom');
  for (const number of [214, 217, 220, 314, 317]) assert.match(directory.get(`FA-${number}`), /Studio$/);
  assert.equal(building.rooms.filter(room => room.told.use === 'washroom').length, 4);
});

test('the FA numbers fit on the corridor walls beside the doors', () => {
  const building = readBuilding(fa),
    mounted = [];
  for (const room of building.rooms) {
    if (!['spine', 'corridorSouth'].includes(room.name) || !room.storey) continue;
    const within = buildCell(building, building.cells[room.cell]).floors.get(room.id);
    for (const { thing, told } of dressRoom(building, room, within, { rules: building.style.dressing, seed: room.id + 1 })) {
      if (thing === 'roomSign') mounted.push(told.name.text);
    }
  }
  assert.deepEqual(mounted.sort(), [...signsOf(building).values()].sort());
});
