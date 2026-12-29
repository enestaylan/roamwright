import assert from 'node:assert/strict';
import test from 'node:test';
import { createPosts } from '../motion/towns/at-posts.js';
import { keptBefore } from '../motion/towns/kept-free.js';
import { createOpenWalkers } from '../motion/towns/open-walkers.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { freeBefore } from '../rendering/world/open-ground.js';

const VIEW = { eye: [0, 1.5, 0], look: [0, 2, 12] },
  flat = () => 0;

test('it holds what is about the eye and between it and what it looks at, for its time and no longer', () => {
  const free = keptBefore(VIEW, { near: 6, wide: 4, seconds: 30 });
  for (const [x, z] of [[0, 5.9], [5.9, 0], [0, -5.9], [1.8, 11.8], [0, 11.8]]) assert.ok(free.holds(x, z), `${x}, ${z}`); // prettier-ignore
  for (const [x, z] of [[0, 12.4], [6.4, 0], [4.5, 11], [0, -6.4]]) assert.ok(!free.holds(x, z), `${x}, ${z}`); // prettier-ignore
  free.pass(100);
  assert.ok(free.isKept(), 'its time runs only once it is seen');
  free.begin();
  free.pass(29);
  assert.ok(free.isKept());
  free.pass(2);
  assert.ok(!free.isKept() && !free.holds(0, 0) && !free.meets([[-9, 0], [9, 0]])); // prettier-ignore
  assert.equal(keptBefore({ eye: [0, 40, 0], look: [0, 0, 60] }), null);
});

test('a line is led round it on the side that is open, and nowhere where none is', () => {
  const free = keptBefore(VIEW),
    line = [[-20, 1], [20, 1]], // prettier-ignore
    round = isOpen => free.round(line, { isOpen, heightAt: flat, own: 0.5 }),
    outside = points => points.every(([x, z]) => !free.holds(x, z));
  const short = round(() => true),
    far = round((_x, z) => z > -3);
  assert.ok(outside(short) && short.some(([, z]) => z < -6), 'the shorter side');
  assert.ok(
    outside(far) && far.some(([, z]) => z > 12) && far.every(([, z]) => z > -3),
    'behind what is looked at, where the other side is shut',
  );
  assert.equal(
    round((_x, z) => Math.abs(z) < 4),
    null,
  );
  assert.deepEqual([short[0], short.at(-1)], line);
});

const within = (free, figures) => figures.filter(({ out = 1, ax, az }) => out === 1 && free.holds(ax, az)).length;
const PLACE = {
  ways: [
    { line: [[-40, 0], [0, 0], [40, 0]], width: 6 }, // prettier-ignore
    { line: [[0, 40], [0, 0], [0, -40]], width: 4 }, // prettier-ignore
  ],
  doors: [{ x: -40, z: 0 }, { x: 40, z: 0 }, { x: 0, z: 40 }, { x: 0, z: -40 }], // prettier-ignore
  stays: [2, 9, 20].map(z => ({ rest: 'talk', spots: [{ x: 3, z, yaw: 1 }, { x: 4, z, yaw: -1 }] })), // prettier-ignore
  ...{ heightAt: flat, count: 60, seed: 3, day: { out: 1, stay: 0.4 } },
};

test('people of a place go round it, stay elsewhere, and have the ground again after its time', () => {
  const free = keptBefore(VIEW),
    people = createPlacePeople({ ...PLACE, free });
  let went = 0;
  free.begin();
  for (let i = 0; i < 300; i++) {
    assert.equal(within(free, people.figures), 0, `after ${i / 10} s`);
    went = Math.max(went, people.figures.filter(({ ax, az, speed }) => speed > 0.3 && Math.hypot(ax, az) < 11).length);
    people.update(0.1);
    if (i < 299) free.pass(0.1);
  }
  assert.ok(went > 3, `${went} go by it`);
  free.pass(1);
  let after = 0;
  for (let i = 0; i < 600; i++) {
    people.update(0.1);
    after = Math.max(after, people.figures.filter(({ out, ax, az }) => out === 1 && Math.hypot(ax, az) < 5).length);
  }
  assert.ok(after > 1, 'nobody comes back');
});

test('where no way leads round it they wait before it', () => {
  const free = keptBefore(VIEW),
    people = createPlacePeople({ ...PLACE, free, isFree: (x, z) => Math.abs(x) < 3 || Math.abs(z) < 3 });
  free.begin();
  for (let i = 0; i < 280; i++) {
    people.update(0.1);
    free.pass(0.1);
    assert.equal(within(free, people.figures), 0, `after ${i / 10} s`);
  }
});

test('who walks a town, stands before a sight or keeps a post is not in it either', () => {
  const free = keptBefore(VIEW),
    walkers = createOpenWalkers({
      ...{ ways: PLACE.ways, heightAt: flat, count: 50, talking: 12, seed: 5, free },
      sights: [{ x: 0, z: 0, up: 9, from: [2, 14], crowd: 20 }],
    }),
    staff = createPosts({ posts: [{ look: 'guard', spots: [[0, 3, 0]] }, { look: 'guard', spots: [[0, 30, 0]] }], heightAt: flat, free }); // prettier-ignore
  free.begin();
  for (let i = 0; i < 280; i++) {
    walkers.update(0.1, i * 0.1);
    staff.update(0.1, 12);
    free.pass(0.1);
    assert.equal(within(free, walkers.figures), 0, `after ${i / 10} s`);
  }
  assert.deepEqual(staff.figures.map(({ home }) => home), [-1, 1]); // prettier-ignore
  free.pass(9);
  staff.update(0.1, 12);
  assert.deepEqual(staff.figures.map(({ home }) => home), [1, 1]); // prettier-ignore
});

test('a world keeps free what its opening view shows: the one its address names, else the first, else where one starts', () => {
  const views = [{ name: 'square', eye: [100, 1.7, 0], look: [100, 2, 9], free: { near: 3 } }, { name: 'gate', eye: [0, 1.7, 50], look: [0, 3, 60] }], // prettier-ignore
    start = { x: 0, z: 0, look: [0, 9] },
    opens = (rows, named) => freeBefore(rows && { views: rows }, { start, named });
  assert.ok(opens(views).holds(100, 2.8) && !opens(views).holds(100, -4) && opens(views, 'gate').holds(0, 45));
  assert.ok(opens(false).holds(0, 5));
  assert.ok(freeBefore({ views }, { start, host: { location: { hash: '#view=gate' } } }).holds(0, 45));
  assert.equal(freeBefore(false, { start: { ...start, up: 12 } }), null);
});
