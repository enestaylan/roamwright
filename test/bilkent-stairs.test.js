// A door into a stair room does not by itself make a way upstairs.
import assert from 'node:assert/strict';
import test from 'node:test';

import { laidPlans } from '../examples/bilkent/buildings.js';
import mosque, { around } from '../examples/bilkent/buildings/mosque.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { railsOfStairs } from '../geometry/premises/stair-rails.js';
import { EYE, goTo, visit } from './visit-building.js';

test('each campus stair room has a stair going up or coming in from below', () => {
  const stranded = [];
  for (const plan of laidPlans) {
    const { rooms, stairs } = readBuilding(plan);
    for (const room of rooms) {
      if (!/stair/i.test(room.name)) continue;
      // An open hall can take a flight without cutting a hole in the floor.
      if (!room.wells.length && !room.holes.length && !stairs.some(stair => stair.room === room.id || stair.above === room.id))
        stranded.push(room.where);
    }
  }
  assert.deepEqual(stranded, []);
});

test('from the north passage both upper walks reach the gallery and the stairs back down to the court', () => {
  const { actor, building } = visit(mosque, around),
    upper = building.storeys[1].y,
    entry = building.rooms.find(room => room.name === 'entry').y,
    rails = railsOfStairs(building);
  for (const side of [-1, 1]) {
    function landing(name) {
      const room = building.rooms.find(room => room.name === (side < 0 ? 'west ' : 'east ') + name);
      const [stair] = room.wells;
      assert.ok(stair, room.where);
      for (const id of [room.id, stair.above]) {
        const { cell, where } = building.rooms[id];
        assert.ok(
          rails.some(rail => rail.cell === cell && rail.guards.length),
          where,
        );
      }
      return stair.landing.y;
    }
    const north = landing('north stairs'),
      tower = landing('stairs');
    function walk(x, z, floor) {
      const reached = goTo(actor, [side * x, z], { seconds: 13 }),
        { player } = actor;
      assert.ok(
        reached && Math.abs(player.y - EYE - floor) < 0.06,
        `towards ${[side * x, z]} at ${floor} m, stopped at ${[player.x, player.z]} at ${player.y - EYE} m`,
      );
    }
    actor.place(side * 3, -52.5, 0);
    actor.player.y = EYE;
    walk(5.3, -52.5, 0);
    walk(5.3, -51.25, 0);
    walk(12.8, -51.25, north);
    walk(12.8, -53, north);
    walk(5.3, -53, upper);
    walk(5.3, -51.1, upper);
    walk(3, -51.1, upper);
    walk(5.3, -51.1, upper);
    walk(5.3, -49.3, upper);
    walk(12.23, -49.3, upper);
    walk(12.27, -28.2, upper);

    // Round the splayed wall beside the stair, then through to the gallery and back.
    const passage = [[10.3, -28.2], [9.5, -25], [9.5, -21.4], [0, -21.4]]; // prettier-ignore
    for (const [x, z] of passage) walk(x, z, upper);
    walk(0, -17.5, upper);
    for (const [x, z] of passage.toReversed()) walk(x, z, upper);
    walk(11.33, -28.2, upper);
    walk(11.33, -20, tower);
    walk(12.8, -20, tower);
    walk(12.8, -28.15, 0);
    walk(12.27, -28.15, 0);
    walk(12.27, -30, 0);

    // From the covered walk into the raised entrance, past the stair foot.
    walk(12.27, -28.2, 0);
    for (const [x, z] of passage.slice(0, -1)) walk(x, z, 0);
    walk(4.5, -21.4, entry);
  }
});

test('in 77 the cross passage between the two corridors opens into the east stair on each floor', () => {
  const { rooms, doors, walls, stairs } = readBuilding(laidPlans.find(plan => plan.name === '77. Yurt')),
    east = rooms.filter(room => room.name === 'stairsEast');
  assert.equal(east.length, 5);
  for (const room of east) {
    const joins = ({ a, b }, from, to) => (a === from && b === to) || (b === from && a === to),
      onFloor = name => rooms.find(other => other.storey === room.storey && other.name === name).id,
      passage = onFloor('wayReturn');
    for (const name of ['wayWest', 'wayEast']) {
      const hall = onFloor(name);
      assert.ok(
        walls.some(wall => wall.kind === 'open' && joins(wall, passage, hall)),
        room.where,
      );
    }
    assert.ok(
      doors.some(door => !door.barred && door.wide >= 1.2 && joins(door, passage, room.id)),
      room.where,
    );
    assert.ok(
      stairs.some(stair => stair.room === room.id || stair.above === room.id),
      room.where,
    );
  }
});
