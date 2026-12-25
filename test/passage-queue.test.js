import test from 'node:test';
import assert from 'node:assert/strict';
import { createPassageQueue } from '../motion/rooms/passage-queue.js';

for (const sign of [-1, 1])
  test('an interrupted queue preserves spacing, contact and momentum in direction ' + sign, () => {
    const queue = createPassageQueue({ count: 5, start: -2 * sign, barrier: 4 * sign, end: 10 * sign });
    const waiting = structuredClone(queue.sample(14));
    for (const [i, row] of waiting.entries()) {
      assert.ok(Math.abs(row.station - row.stop) < 1e-8);
      assert.ok(sign * (4 * sign - row.station) >= 0.609);
      if (i) assert.ok(row.arrival > waiting[i - 1].arrival);
      assert.equal(row.left.lift + row.right.lift, 0);
    }
    queue.openAt(14);
    const after = structuredClone(queue.sample(16.5));
    assert.deepEqual(queue.sample(14), waiting);
    let previous = null;
    for (let frame = 0; frame < 27 * 60; frame++) {
      const rows = queue.sample(frame / 60);
      for (const [i, row] of rows.entries()) {
        if (i) assert.ok(sign * (rows[i - 1].station - row.station) >= 0.95999);
        assert.ok(row.speed >= 0 && row.speed <= 1);
        assert.ok(row.left.lift === 0 || row.right.lift === 0);
        assert.equal(row.left.load + row.right.load, 1);
        if (!previous) continue;
        const last = previous[i];
        assert.ok(Math.abs(last.speed - row.speed) * 60 < 1.57);
        for (const foot of ['left', 'right']) {
          const now = row[foot],
            then = last[foot];
          const speed = Math.abs(now.station - then.station) * 60;
          assert.ok(speed < 4.6);
          if (now.lift === 0 && then.lift === 0) assert.ok(speed < 1e-7);
        }
      }
      previous = structuredClone(rows);
    }
    assert.deepEqual(queue.sample(16.5), after);
    for (const row of queue.sample(30)) assert.ok(Math.abs(row.station - row.finish) < 1e-8);
  });

test('a gate needs room for all followers and a moderate speed', () => {
  const spec = { count: 3, start: 0, barrier: 3, end: 7 };
  for (const override of [{ gap: 0.4 }, { speed: 2 }, { clearance: 0.2 }, { end: 5 }])
    assert.throws(() => createPassageQueue({ ...spec, ...override }), RangeError);
});
