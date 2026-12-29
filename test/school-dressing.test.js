// What a school has in its corridors: its own words on every board and sheet, a case only where it shows something, and the rules of any house round them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { DRESSINGS, dressRoom } from '../geometry/premises/room-dressing.js';
import { SCHOOL_DOORS, schoolDressing } from '../geometry/premises/school-dressing.js';
import { THINGS } from '../geometry/props/thing-kinds.js';

const NOTICES = ['Choir\nTuesday 18.00'],
  POSTERS = ['Spring concert\nFriday 20.00'];

function hungIn(told) {
  const building = readBuilding({
      name: 'School',
      outline: [[0, 0], [0, 3], [40, 3], [40, 0]], // prettier-ignore
      style: { dressing: schoolDressing(told), doors: SCHOOL_DOORS },
      storeys: [{ height: 3.4, rooms: { name: 'corridor', blind: true, doors: [{ at: [0, 1.5], wide: 1.4 }] } }],
    }),
    [room] = building.rooms;
  return dressRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id), { rules: schoolDressing(told), seed: 3 });
}

test('every rule is of a thing there is, and all of any house are among them', () => {
  const rules = schoolDressing({ shows: ['globe'] });
  assert.deepEqual(rules.filter(({ thing }) => !THINGS[thing]).map(({ thing }) => thing), []); // prettier-ignore
  for (const rule of DRESSINGS.today) assert.ok(rules.includes(rule), rule.thing);
  assert.equal(
    schoolDressing({ base: [] }).some(rule => DRESSINGS.today.includes(rule)),
    false,
  );
});

test('a corridor bears the words of its house, and a case only of a house that shows something', () => {
  const hung = hungIn({ notices: NOTICES, posters: POSTERS, shows: ['globe'], cases: { every: 10, wide: 1 } }),
    of = (list, name) => list.filter(({ thing }) => thing === name).map(({ told }) => told);
  assert.ok(of(hung, 'noticeBoard').length > 1);
  for (const { texts } of of(hung, 'noticeBoard')) assert.deepEqual(texts, NOTICES);
  const posters = of(hung, 'wallSheet').filter(({ shows }) => shows !== 'timetable');
  assert.ok(posters.length && posters.every(({ text }) => text === POSTERS[0]), JSON.stringify(posters[0]));
  const [showcase] = of(hung, 'showcase');
  assert.deepEqual([showcase.wide, showcase.holds], [1, ['globe']]);
  const bare = hungIn();
  assert.equal(of(bare, 'showcase').length, 0);
  assert.ok(of(bare, 'wallSheet').every(({ text }) => text === undefined));
});
