import assert from 'node:assert/strict';
import test from 'node:test';
import { standingPoints } from '../motion/people/body-fall.js';
import { JOINT, JOINTS } from '../motion/people/body-segments.js';
import { FallObstacles } from '../motion/people/fall-obstacles.js';
import { PersonFall } from '../motion/people/person-fall.js';

// a wall that fills z > 0.6, as a world tells of it
const wall = (x, z, r) => (z + r > 0.6 ? { x, z: 0.6 - r } : null);
const still = new Float64Array(3 * JOINTS);

function falls({ y = 0, z = 0, world, start = 'struck', way = [0, 1], from, speeds = still }) {
  const one = new PersonFall(),
    places = standingPoints(),
    obstacles = new FallObstacles(world);
  for (let j = 0; j < places.length; j += 3) {
    places[j + 1] += y;
    places[j + 2] += z;
  }
  one.begin(places, speeds, { start, way, seed: 0.4, dies: true, ground: () => 0 });
  obstacles.begin(from);
  const a = { space: 'field' };
  let furthest = -9;
  for (let n = 0; n < 480 && one.step(1 / 60); n++) {
    obstacles.keepOut(a, one.body, one.middle);
    furthest = Math.max(furthest, one.body.x[3 * JOINT.head + 2]);
  }
  return { one, furthest };
}

test('a body goes down along a wall and not through it, and ends lying', () => {
  const { one } = falls({ world: { pushOut: wall } });
  for (let i = 0; i < JOINTS; i++) assert.ok(one.body.x[3 * i + 2] < 0.65, `part ${i} at ${one.body.x[3 * i + 2]}`);
  assert.ok(one.middle[1] < 0.5, `${one.middle[1]} m up`);
  assert.ok(falls({ world: {} }).furthest > 0.6, 'where nothing stands it goes on');
});

test('who falls from the wall itself is not held in it', () => {
  const { one } = falls({ y: 6, z: 0.8, way: [0, -1], start: 'push', world: { pushOut: wall } });
  assert.ok(one.middle[2] < 0.6 && one.middle[1] < 0.4, one.middle.join(' '));
});

test('somebody in the way is not fallen through, and one who lies there does not count', () => {
  const near = { active: true, kind: 'human', space: 'field', pose: 'guard', x: 0, y: 0, z: 0.9 },
    gap = one => Math.min(...[JOINT.head, JOINT.neck, JOINT.waist].map(i => Math.hypot(one.body.x[3 * i], one.body.x[3 * i + 2] - 0.9)));
  assert.ok(gap(falls({ world: { others: () => [near] } }).one) > 0.2);
  assert.deepEqual([...falls({ world: { others: () => [{ ...near, pose: 'dead' }] } }).one.middle], [...falls({ world: {} }).one.middle]);
});

test('one thrown from a saddle meets a wall as high as they fly, and one from a roof goes over it', () => {
  const speeds = new Float64Array(3 * JOINTS).map((_, j) => (j % 3 === 2 ? 5 : 0)),
    past = from => {
      let into = -9;
      const { one, furthest } = falls({ y: 0.9, world: { pushOut: wall }, start: 'thrown', from, speeds });
      for (let i = 0; i < JOINTS; i++) into = Math.max(into, one.body.x[3 * i + 2]);
      return [furthest, into];
    };
  const [furthest, into] = past(1.9);
  assert.ok(furthest < 0.85 && into < 0.7, `its head ${furthest}, at rest ${into}, before a wall at 0.6`);
  assert.ok(past(9)[0] > 0.85, 'a world says no more of its walls than where they are');
});
