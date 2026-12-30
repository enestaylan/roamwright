import assert from 'node:assert/strict';
import test from 'node:test';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { houseJobs, housePosts } from '../motion/towns/house-people.js';
import { indoorsOf } from '../motion/towns/people-indoors.js';
import { shareAt } from '../motion/towns/place-hours.js';
import { layPlaces } from '../motion/towns/place-layout.js';
import { createPlacePeople } from '../motion/towns/place-people.js';

const rooms = houseJobs(HOUSES_READ)['people indoors'];

test('canteen tables, corridors and study rooms empty overnight, while the library still has readers in the evening', () => {
  for (const name of ['food-court', 'marmara', 'saygun', 'library-a', 'library-b']) {
    const parts = rooms(name);
    assert.ok(parts.length > 0);
    for (const part of parts) {
      assert.equal(shareAt(part.day.out, 1), 0, name);
      if (name.startsWith('library')) assert.ok(shareAt(part.day.out, 21) > 0, name);
    }
    if (name === 'food-court') {
      const people = createPlacePeople({ ...indoorsOf(parts[0]), hour: 8 + 1 / 3 });
      // Seat assignments come first. They take up the meal on the following ticks.
      for (let step = 0; step < 40; step++) people.update(0.05);
      assert.ok(people.figures.some(f => f.out && f.role === 'sit' && f.at === 'dine'));
    }
  }
});

test('at lunch both dining floors and the café have seated guests and short clear lines with staff behind the counters', () => {
  for (const name of ['marmara', 'saygun']) {
    const house = HOUSES_READ.find(h => h.name === name),
      staff = housePosts([house]),
      parts = rooms(name).map(indoorsOf),
      counters = parts.filter(part => part.queues.length);
    assert.equal(counters.length, name === 'marmara' ? 2 : 1);
    assert.ok(parts.reduce((n, p) => n + p.count, 0) <= house.most);
    for (const part of counters) {
      const clear = (x, z) =>
          part.obstacles.clear(x, z, part.heightAt(x, z), 0.24) && part.blocks.every(b => Math.hypot(b.x - x, b.z - z) >= b.r),
        people = createPlacePeople({ ...part, hour: 12 + 2 / 3 }),
        posts = staff.filter(p => p.y === part.heightAt(...part.queues[0].line[0])),
        { queuePlaces } = layPlaces(part);
      assert.equal(queuePlaces.length, 1);
      const [{ line, told }] = queuePlaces;
      assert.equal(line.length, name === 'marmara' ? 9 : 5);
      assert.ok(line.every(({ x, z }) => clear(x, z)));
      for (let i = 1; i < line.length; i++) assert.ok(Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z) >= 0.7);
      assert.ok(posts.length && posts.every(p => p.spots.every(([x, z]) => clear(x, z))));
      for (let hour = 0; hour < 24; hour += 0.25)
        if (shareAt(told.hours, hour) > 0)
          assert.ok(
            posts.some(p => shareAt(p.hours, hour) > 0.5),
            name,
          );
      assert.ok(people.told().staying > line.length);
      assert.ok(people.told().queueing > 0);
    }
  }
});
