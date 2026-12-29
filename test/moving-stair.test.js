import assert from 'node:assert/strict';
import test from 'node:test';

import { GeometryBuilder } from '../geometry/builder/builder.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { movingStair, stepsOfMovingStair } from '../geometry/props/moving-stair.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { STORE_HOUSE } from './walk-in-plan.js';

const EYE = 1.7,
  TICK = 1 / 60;

// The bounds of a builder's corners as they are laid by a matrix.
function boundsOf(builders, matrix = null) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (const { positions, count } of builders)
    for (let i = 0; i < count; i += 3) {
      const [x, y, z] = positions.subarray(i, i + 3),
        m = matrix?.elements,
        at = m
          ? [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]
          : [x, y, z];
      at.forEach((value, k) => {
        low[k] = Math.min(low[k], value);
        high[k] = Math.max(high[k], value);
      });
    }
  return { low, high };
}

test('a moving stair climbs from floor to floor between its balustrades, and costs less from farther off', () => {
  const counts = [0, 1, 2].map(detail => {
      const into = new GeometryBuilder(),
        joints = movingStair(into, { high: 4.5, long: 7.8, detail });
      assert.ok(Math.abs(joints.top.at.elements[13] - joints.foot.at.elements[13] - 4.5) < 1e-6, 'one steps off a floor higher');
      const { low, high } = boundsOf([into]);
      assert.ok(low[1] >= 0 && high[1] > 5.3 && high[1] < 5.8, `from ${low[1]} to ${high[1]} m`);
      assert.ok(Math.abs(high[0] - 1.34) < 0.01 && Math.abs(low[0] + 1.34) < 0.01, 'two lanes with their decks');
      return into.count;
    }),
    [near, across, far] = counts;
  assert.ok(near > across * 1.4 && across > far * 1.4, `${counts}`);
  assert.equal(stepsOfMovingStair({ high: 4.5 }), 20);
  assert.throws(() => movingStair(new GeometryBuilder(), { lanes: 0 }));
});

test('a plan has moving stairs through a floor and up to the edge of a gallery, built in the room they rise from', () => {
  const building = readBuilding(STORE_HOUSE),
    [hall] = building.rooms,
    { floors } = buildCell(building, building.cells[0]),
    { fits } = fitRoom(building, hall, floors.get(hall.id));
  assert.deepEqual(
    building.stairs.map(({ flights, moving }) => [flights.length, moving.lanes]),
    [[2, 2], [1, 1], [2, 2]], // prettier-ignore
  );
  assert.equal(fits.length, building.stairs.length + 1, 'one fitting per stair and one for the bank and ticket machines');
  for (const {
    gate: [a, b],
    flights,
    lanes,
  } of building.stairs) {
    assert.equal(lanes.length, flights.length);
    assert.ok(
      Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - flights.reduce((width, flight) => width + flight.width, 0)) < 1e-6,
      'the full landing is open',
    );
  }
  building.stairs.forEach(({ hole }, i) => {
    const { low, high } = boundsOf(
        Object.values(fits[i].builders).filter(each => each?.positions),
        fits[i].matrix,
      ),
      [zs, xs] = [hole.map(point => point[1]), hole.map(point => point[0])];
    assert.ok(Math.abs(low[2] - Math.min(...zs)) < 0.02 && Math.abs(high[2] - Math.max(...zs)) < 0.02, `stair ${i} fills its breadth`);
    assert.ok(low[0] < Math.min(...xs) - 1 && low[0] > Math.min(...xs) - 2.8, `its plates lie before its area: ${low[0]}`);
  });
  const turning = { ...STORE_HOUSE, storeys: [{ ...STORE_HOUSE.storeys[0], stairs: [{ area: [5, 3, 12.8, 5.7], up: '+x', turns: 1, moving: {} }] }, STORE_HOUSE.storeys[1]] }; // prettier-ignore
  assert.throws(() => readBuilding(turning), /a moving stair does not turn/);
});

test('one goes up each lane of a moving stair on foot', () => {
  const building = readBuilding(STORE_HOUSE),
    field = createPrismField(buildingSolids(building)),
    spaces = createSpaces({ id: 'land', bound: 200, ground: () => 0, ceiling: () => 60, waterLevel: -90 }),
    actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  spaces.addOverhead(field);
  spaces.solids.add(field);
  for (const { flights } of building.stairs)
    for (const { from, to } of flights) {
      const way = Math.sign(to[0] - from[0]),
        end = to[0] + way * 1.5;
      actor.place(from[0] - way * 1.5, from[1], 0);
      actor.player.yaw = Math.atan2(-way, 0);
      actor.input.forward = 1;
      for (let i = 0; i < 60 * 12 && (end - actor.player.x) * way > 0; i++) actor.update(TICK);
      assert.ok(Math.abs(actor.player.y - EYE - 4.5) < 0.1, `up from ${from}: at ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`);
    }
});
