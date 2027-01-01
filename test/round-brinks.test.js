// Nobody goes over a rail or a brink to a seat: where a floor rises in a room, its ways go by the steps and aisles there are.
import assert from 'node:assert/strict';
import test from 'node:test';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { createFootRoutes, footNet, islandsOf, waysOnFoot } from '../motion/towns/foot-net.js';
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
    points = floor.upTo([[[1, -3], [1, 3]]], [5, 3]); // prettier-ignore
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

test('a stand whose rows rise to a gallery is come to from there: down its aisle from the gate in the rail, to every seat', () => {
  const GATE = [[12, 6.4], [12, 7.6]], // prettier-ignore
    building = readBuilding({
      name: 'Sports hall',
      outline: [[0, 0], [0, 14], [16, 14], [16, 0]], // prettier-ignore
      storeys: [
        {
          height: 3.2,
          rooms: {
            ...{ cut: 'x', at: [12] },
            parts: [
              {
                name: 'court',
                // a parapet at its foot: the rows are reached from the gallery alone
                hall: { kind: 'grandstand', foot: [4.85, 7], yaw: -Math.PI / 2, gap: 0, stage: null, boards: null, wide: 10, rows: 8, deep: 6.995 / 8, base: 0.8, rise: 2.4 / 7, aisles: [[0, 1.2]] }, // prettier-ignore
                doors: [{ at: [0, 3] }, { at: [0, 11] }], // prettier-ignore
              },
              { name: 'store', doors: [{ at: [16, 7] }] },
            ],
          },
        },
        {
          height: 3,
          rooms: {
            ...{ cut: 'x', at: [12] },
            parts: [
              { name: 'court', over: 'court' },
              { name: 'gallery', sides: { court: { open: { gates: [GATE] } } }, doors: [{ at: [16, 3] }, { at: [16, 11] }] }, // prettier-ignore
            ],
          },
        },
      ],
    }),
    parts = peopleIndoors(building, [{ room: 'court', does: { chat: 1, listen: 2 }, share: 0.3 }, { storey: 1, does: 'pass', many: 4 }], { seed: 5 }), // prettier-ignore
    onRows = parts.filter(({ stays }) => stays.some(({ spots }) => spots[0].y > 1));
  assert.ok(onRows.length, 'nobody sits on the rows');
  for (const { ways, doors, stays, heightAt, count } of onRows) {
    const net = footNet(waysOnFoot(ways, heightAt)),
      { nearest } = createFootRoutes(net),
      islands = islandsOf(net),
      cut = stays.filter(({ by, spots }) => islands.of[nearest(...(by[0] ?? [spots[0].x, spots[0].z])).link] !== islands.most),
      floor = createBrinkWays({ within: [[[0, 0], [0, 14], [12, 14], [12, 0]]], heightAt }); // prettier-ignore
    assert.equal(cut.length, 0, `${cut.length} of ${stays.length} seats cannot be reached`);
    assert.ok(count > 0 && doors.every(({ x, z }) => Math.abs(x - 11.8) < 0.5 && z > 6 && z < 8), JSON.stringify(doors));
    for (const { by, spots } of stays)
      assert.ok(floor.isOpen([...by, [spots[0].x, spots[0].z]]), `over a brink to ${JSON.stringify(spots[0])}`);
  }
  const gallery = parts.find(({ heightAt }) => heightAt(14, 7) === 3.2);
  assert.ok(
    gallery.doors.some(({ x, z }) => x > 12 && x < 12.8 && Math.abs(z - 7) < 0.6),
    'no way down from the gallery',
  );
});
