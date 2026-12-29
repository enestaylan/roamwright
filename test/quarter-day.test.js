import assert from 'node:assert/strict';
import test from 'node:test';
import { quarterDay } from '../motion/towns/quarter-day.js';

const lanes = [{ line: [[-40, 0], [40, 0]], width: 4 }, { line: [[0, -30], [0, 30]], width: 3 }], // prettier-ignore
  plots = [[-20, -7, 0], [20, 7, Math.PI], [-30, 7, Math.PI], [30, -7, 0]].map(([x, z, turn]) => ({ x, z, deep: 8, turn })); // prettier-ignore

// Lets some minutes pass at an hour.
function atHour(people, hour, minutes = 4) {
  for (let i = 0; i < minutes * 60 * 10; i++) people.update(0.1, hour);
  return people.told();
}

test('people of a quarter are out by day, in by night, and stand in line and meet when it is time', () => {
  const [people] = quarterDay({
      ...{ lanes, plots, count: 30, groundAt: () => 0 },
      meetings: [{ x: 6, z: 6, count: 4, hours: [[7, 0], [8, 1], [18, 0]] }], // prettier-ignore
      queues: [{ line: [[3, -3], [10, -3]], serves: 20 }], // prettier-ignore
    }),
    night = atHour(people, 3),
    day = atHour(people, 9);
  assert.equal(night.out, 0);
  assert.ok(day.out > 8, `${day.out} are out`);
  let [met, stood] = [0, 0];
  for (let i = 0; i < 20; i++) {
    const { staying, queueing } = atHour(people, 9, 0.5);
    met = Math.max(met, staying);
    stood = Math.max(stood, queueing);
  }
  assert.ok(met > 0 && stood > 0);
  assert.ok(atHour(people, 23, 6).out < 3);
});

test('nobody lives beyond the quarter, nobody carries a telephone, and the same seed gives the same day', () => {
  const [near] = quarterDay({ lanes, plots: [...plots, { x: 900, z: 0, deep: 8, turn: 0 }], within: (x, z) => Math.hypot(x, z) < 50, groundAt: () => 0, count: 40 }), // prettier-ignore
    [again] = quarterDay({ lanes, plots, groundAt: () => 0, count: 40 });
  assert.ok(near.reach < 200);
  assert.ok(near.figures.every(({ role }) => role !== 'phone'));
  atHour(near, 9, 1);
  atHour(again, 9, 1);
  assert.deepEqual(near.figures.map(({ ax, az }) => [ax, az]), again.figures.map(({ ax, az }) => [ax, az])); // prettier-ignore
});
