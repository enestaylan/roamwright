// Nobody goes over a rail or a brink to a seat: where a floor rises in a room, its ways go by the steps and aisles there are.
import assert from 'node:assert/strict';
import test from 'node:test';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { waysOnFoot } from '../motion/towns/foot-net.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createBrinkWays } from '../motion/towns/round-brinks.js';

const ROOM = [[[0, -4], [0, 4], [6, 4], [6, -4]]]; // prettier-ignore
// A platform 1 m high in the far corner, with a ramp up to it.
const ramped = (x, z) => (x <= 2 ? 0 : z > 1 ? 1 : Math.max(0, (z + 3) / 4));

test('a way over a brink goes round by the ramp, and there is none to a place no step leads up to', () => {
  const floor = createBrinkWays({ within: ROOM, heightAt: ramped });
  assert.ok(floor.isOpen([[1, -3], [1, 3]])); // prettier-ignore
  assert.ok(!floor.isOpen([[1, 3], [5, 3]])); // prettier-ignore
  const way = floor.between([1, 3], [5, 3]);
  assert.deepEqual([way[0], way.at(-1)], [[1, 3], [5, 3]]); // prettier-ignore
  assert.ok(floor.isOpen(way) && way.some(([, z]) => z < -1), JSON.stringify(way));
  const alone = createBrinkWays({ within: ROOM, heightAt: x => (x > 2 ? 1 : 0) });
  assert.equal(alone.between([1, 3], [5, 3]), null);
});

test('one comes up to the level of a seat before one goes along its row', () => {
  const floor = createBrinkWays({ within: ROOM, heightAt: ramped }),
    points = floor.upTo([[1, -3], [1, 3]], [5, 3]); // prettier-ignore
  assert.ok(floor.isOpen([...points, [5, 3]]));
  assert.ok(Math.abs(ramped(...points.at(-1)) - 1) < 0.1);
});

test('a hall with its door beside the rows is open to its audience, by the front and the aisles', () => {
  const building = readBuilding({
      name: 'School',
      outline: [[0, 0], [0, 14], [16, 14], [16, 0]], // prettier-ignore
      storeys: [
        {
          height: 6,
          rooms: {
            ...{ cut: 'x', at: [13] },
            parts: [
              { name: 'hall', hall: { foot: [6, 12.5], yaw: 0, rows: 9, wide: 8, rise: 0.25 }, doors: [{ to: 'passage', at: [13, 4] }] },
              { name: 'passage', use: 'passage', doors: [{ at: [16, 2] }, { at: [16, 12] }] },
            ],
          },
        },
      ],
    }),
    parts = peopleIndoors(building, [{ room: 'hall', does: 'lecture', share: 1 }], { seed: 3 });
  for (const { ways, stays, heightAt } of parts) {
    assert.deepEqual(waysOnFoot(ways, heightAt), ways, 'a way is cut at a brink');
    const floor = createBrinkWays({ within: ROOM, heightAt });
    for (const { by, spots } of stays)
      assert.ok(floor.isOpen([...by, [spots[0].x, spots[0].z]]), `over a brink to ${JSON.stringify(spots[0])}`);
  }
  assert.ok(parts.some(({ stays }) => stays.length > 10));
});
