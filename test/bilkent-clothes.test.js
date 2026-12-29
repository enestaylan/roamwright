import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { HEADSCARVES, campusOutdoors } from '../examples/bilkent/life/outdoors.js';
import { campusLife, peopleOf } from '../examples/bilkent/life/people.js';
import { startShuttle } from '../examples/bilkent/life/shuttle.js';
import { STAFF_LOOKS } from '../geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

const told = campusGround(plans),
  campus = layCountry(told);

test('every look with a headscarf is one of those that nobody has by chance', () => {
  const worn = [...STUDENT_LOOKS, ...STAFF_LOOKS]
    .filter(({ wears }) => wears?.some(({ cut }) => cut === 'headscarf'))
    .map(({ name }) => name);
  assert.deepEqual(worn, [...HEADSCARVES]);
  const { people } = campusLife(12, told.flights);
  for (const { without } of people.movers({ groundAt: campus.heightAt })) assert.deepEqual(without, HEADSCARVES);
  for (const { without } of peopleOf(
    'sa',
    plans.find(({ name }) => name.includes('(SA)')),
    11,
  ).movers())
    assert.deepEqual(without, HEADSCARVES);
});

test('a few women wear one, three to six by day, and none of them comes to the middle of the campus', () => {
  const parts = campusOutdoors(
      campus.heightAt,
      startShuttle(campus.heightAt, () => []),
      told.flights,
    ),
    MIDDLE = { x0: -118, z0: -134, x1: 60, z1: 348 }; // the square, the library, the steps of the houses, the canteens and the ways between them
  for (const hour of [9.4, 10.42, 12.7, 16.4, 18.6, 22]) {
    const counts = Array.from({ length: 60 }, () => 0);
    for (const part of parts.filter(({ wears }) => wears)) {
      const people = createPlacePeople({ ...part, hour }),
        few = people.figures.filter(({ look }) => HEADSCARVES.includes(look));
      for (let second = 0; second < counts.length; second++) {
        for (let k = 0; k < 5; k++) people.update(0.2, hour);
        for (const { out, ax, az } of few) {
          if (out !== 1) continue;
          counts[second]++;
          assert.ok(!(ax > MIDDLE.x0 && ax < MIDDLE.x1 && az > MIDDLE.z0 && az < MIDDLE.z1), `at ${ax.toFixed(0)}, ${az.toFixed(0)}`);
        }
      }
    }
    assert.ok(Math.max(...counts) <= 6, `${Math.max(...counts)} at ${hour}`);
    const usual = counts.sort((a, b) => a - b)[counts.length / 2];
    assert.ok(usual >= (hour < 20 ? 3 : 1), `${usual} at ${hour}`);
  }
});
