import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { PASTIME_THINGS, pastimeThing } from '../geometry/people/pastime-things.js';
import { limbTo } from '../motion/bodies/limb-to-place.js';
import { turn } from '../motion/people/arm-to-place.js';
import { AT_REST, PASTIMES, poseHands, restPose, settlePose, standsBefore, thingOf } from '../motion/people/pastimes.js';
import { personToday } from './posed-people.js';

const STILL = { t: 3, own: 0.3, rest: 0, shift: 0 },
  person = personToday(todaysBodies(), 'tee'),
  lowest = points => points.reduce((least, y, i) => (i % 3 === 1 ? Math.min(least, y) : least), Infinity);

test('whoever rests lies on the ground: not in it, and not over it', () => {
  for (const focus of AT_REST)
    for (const ph of [0.4, 1, 2.3, 7.7]) {
      const low = lowest(person.pose({ focus, ph, t: 3 }));
      assert.ok(low > -0.065 && low < 0.02, `${focus} (${ph}): the lowest of them is at ${low.toFixed(3)} m`);
    }
});

test('nobody goes through the ground or jumps as they sit down or get up', () => {
  for (const focus of AT_REST) {
    let was = null;
    for (let settled = 0.001; settled <= 1; settled += 0.02) {
      const points = person.pose({ focus, settled, t: 3 }),
        low = lowest(points);
      assert.ok(low > -0.09, `${focus} at ${settled.toFixed(2)}: ${low.toFixed(3)} m`);
      const most = was ? points.reduce((far, v, i) => Math.max(far, Math.abs(v - was[i])), 0) : 0;
      assert.ok(most < 0.3, `${focus} at ${settled.toFixed(2)}: a point goes ${most.toFixed(2)} m in one fiftieth of the way`);
      was = points;
    }
  }
});

test('one begins to sit down where one stands, that far before the spot', () => {
  for (const rest of ['sit', 'ground']) {
    const body = bindBody();
    settlePose(body, rest, 1e-6, STILL);
    assert.ok(Math.abs(body.root.position.z - standsBefore(rest)) < 1e-3);
    settlePose(bindBody(), rest, 1e-6, { ...STILL, table: true });
  }
});

test('a limb ends where it is told to, its joint to the side it is told', () => {
  const long = [0.46, 0.39],
    from = [-0.1, 0.13, 0],
    to = [0.1, 0.07, 0.3],
    { turns, bend } = limbTo({ long, from, to, joint: [-1, 0.3, 0.5] }),
    upper = turn(turns),
    down = (axes, by) => axes[1].map(v => -v * by),
    lower = turn([bend, 0, 0])[1].map((_, k) => [0, 1, 2].reduce((sum, i) => sum + upper[i][k] * turn([bend, 0, 0])[1][i], 0)),
    knee = from.map((v, k) => v + down(upper, long[0])[k]),
    ends = knee.map((v, k) => v - lower[k] * long[1]);
  ends.forEach((v, k) => assert.ok(Math.abs(v - to[k]) < 1e-6));
  assert.ok(knee[0] < -0.2);
});

test('whoever has something in their hands has it drawn, and every thing told of is made', () => {
  const body = bindBody();
  for (const rest of AT_REST)
    for (const at of PASTIMES) {
      restPose(body, rest, STILL);
      if (at === 'chat' || !poseHands(body, rest, at, STILL)) continue;
      const thing = thingOf(body, rest, at, false);
      if (thing) assert.ok(PASTIME_THINGS.includes(thing.kind), `${at}: ${thing.kind}`);
    }
  for (const kind of PASTIME_THINGS)
    for (const geometry of pastimeThing(kind)) {
      const { position, normal, color } = geometry.attributes;
      assert.ok(position.count > 0 && position.count === normal.count && position.count === color.count && position.count < 2400, kind);
      assert.ok(position.array.every(Number.isFinite), kind);
    }
  assert.throws(() => pastimeThing('harp'), /harp/);
});
