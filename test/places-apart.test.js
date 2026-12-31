import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { placesApart } from '../motion/towns/places-apart.js';

const lane = z => ({ line: [[-60, z], [0, z], [60, z]], width: 3 }); // prettier-ignore
const doorsOf = z => [-60, 60].map(x => ({ x, z }));

test('the people of a place are spread over all its paths where a wall parts them, as many as before', () => {
  // two lanes, and a third that a wall of three metres cuts off from half its length
  const place = {
      ...{ ways: [lane(0), lane(30), lane(60)], doors: [...doorsOf(0), ...doorsOf(30), ...doorsOf(60)] },
      ...{ stays: [{ spots: [{ x: 5, z: 33, yaw: 0 }] }], heightAt: (x, z) => (z > 45 && x > 20 ? 3 : 0), count: 60, seed: 4 },
    },
    where = groups => {
      const lanes = new Set(),
        crowds = groups.map(createPlacePeople);
      for (let i = 0; i < 200; i++)
        for (const people of crowds) {
          people.update(0.5, 12);
          for (const { ax, az, out } of people.figures) if (out === 1 && Math.abs(ax) < 55) lanes.add(Math.round(az / 30));
        }
      return [...lanes].sort();
    };
  assert.equal(where([place]).length, 1, 'by itself the whole crowd walks one lane');
  const apart = placesApart(place);
  assert.equal(apart.length, 2);
  assert.equal(
    apart.reduce((sum, { count }) => sum + count, 0),
    60,
  );
  assert.deepEqual(where(apart), [0, 1]);
  for (const { ways, doors, stays } of apart) {
    const [z] = ways[0].line.map(point => point[1]);
    assert.ok(doors.length === 2 && doors.every(door => door.z === z));
    assert.equal(stays.length, z === 30 ? 1 : 0);
  }
});

test('a place in one piece, one with no count and round trips stay as they are', () => {
  const whole = { ways: [lane(0)], doors: doorsOf(0), heightAt: () => 0, count: 20 };
  assert.deepEqual(placesApart(whole), [whole]);
  for (const more of [{ count: undefined }, { roundTrips: true }, { doors: null }]) {
    const place = { ways: [lane(0), lane(30)], doors: [...doorsOf(0), ...doorsOf(30)], heightAt: () => 0, count: 20, ...more };
    assert.equal(placesApart(place)[0], place);
  }
});

test('looks and dogs told by name are worn once', () => {
  const place = {
      ways: [lane(0), lane(30)],
      doors: [...doorsOf(0), ...doorsOf(30)],
      heightAt: () => 0,
      count: 21,
      wears: ['a'],
      dogs: ['b'],
    },
    [first, second] = placesApart(place);
  assert.deepEqual([first.wears, first.dogs, second.wears, second.dogs], [['a'], ['b'], [], []]);
  assert.deepEqual([first.count, second.count], [11, 10]);
});
