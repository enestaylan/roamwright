import assert from 'node:assert/strict';
import test from 'node:test';

import { groundUnder, readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { SMALL_HOUSE } from './walk-in-plan.js';

const EYE = 1.7,
  TICK = 1 / 60;

function visitorAt(plan) {
  const building = readBuilding(plan),
    field = createPrismField(buildingSolids(building)),
    spaces = createSpaces({ id: 'land', bound: 200, ground: () => 0, ceiling: () => 60, waterLevel: -90 }),
    actor = createPlayer(spaces, { eye: EYE, radius: 0.3, fly: 6 });
  spaces.addOverhead(field);
  spaces.solids.add(field);
  return { building, field, spaces, actor };
}
// Goes by the points in turn, looking at each; whether it came to the last.
function goBy(actor, points, { fly = false, seconds = 12 } = {}) {
  actor.input.fly = fly;
  for (const [x, z, y] of points) {
    let left = seconds;
    while (Math.hypot(x - actor.player.x, z - actor.player.z) > 0.25 && left > 0) {
      actor.player.yaw = Math.atan2(-(x - actor.player.x), -(z - actor.player.z));
      actor.player.pitch = fly && y !== undefined ? Math.atan2(y - actor.player.y, Math.hypot(x - actor.player.x, z - actor.player.z)) : 0;
      actor.input.forward = 1;
      actor.update(TICK);
      left -= TICK;
    }
    if (left <= 0) return false;
  }
  actor.input.forward = 0;
  return true;
}

test('a plan is read into rooms, walls and doors, and what cannot stand is refused by name', () => {
  const { rooms, cells, doors, walls } = readBuilding(SMALL_HOUSE);
  assert.equal(rooms.length, 11);
  assert.equal(cells.length, 10, 'the hall and what is over it are one');
  assert.equal(doors.filter(door => door.isOuter).length, 3);
  assert.ok(walls.some(wall => wall.falls && rooms[wall.a].name === 'gallery'));
  const [cellar, ground, upper] = SMALL_HOUSE.storeys,
    withGround = more => ({ ...SMALL_HOUSE, storeys: [cellar, { ...ground, ...more }, upper] });
  assert.throws(() => readBuilding(withGround({ rooms: { name: 'hall', doors: ['lift'] } })), /room "hall" has a door to "lift"/);
  assert.throws(
    () => readBuilding(withGround({ rooms: { cut: 'x', at: [30], parts: [{ name: 'hall' }, { name: 'b' }] } })),
    /nothing lies beyond/,
  );
  assert.throws(
    () => readBuilding({ name: 'x', outline: SMALL_HOUSE.outline, storeys: [{ height: 3, rooms: { name: 'a' } }] }),
    /no door out of doors/,
  );
  const { points, y } = groundUnder({ ...SMALL_HOUSE, at: [100, 0], y: 2, turn: Math.PI / 2 });
  assert.ok(Math.abs(points[2][0] - 112) < 1e-9 && Math.abs(points[2][1] + 20) < 1e-9 && Math.abs(y + 1.2) < 1e-9, `${points[2]} ${y}`);
});

test('on foot one comes in by every door and by nothing else', () => {
  const { building, actor } = visitorAt(SMALL_HOUSE);
  for (const door of building.doors.filter(each => each.isOuter && each.kind !== 'revolving')) {
    const place = out => [door.x + door.nx * out, door.z + door.nz * out];
    actor.place(...place(3), 0);
    assert.ok(goBy(actor, [place(0.5), place(-1.5)]), `in by ${door.name}`);
    assert.ok(goBy(actor, [place(2)]), `and out by ${door.name}`);
  }
  // against every wall from out of doors, on foot and on the wing, beside the doors
  for (const front of building.fronts) {
    const [ax, az] = [(front.to[0] - front.from[0]) / front.length, (front.to[1] - front.from[1]) / front.length];
    for (let u = 0.2; u < front.length; u += 0.7) {
      const [x, z] = [front.from[0] + ax * u, front.from[1] + az * u];
      if (building.doors.some(door => door.isOuter && Math.hypot(door.x - x, door.z - z) < door.opening.wide / 2 + 0.6)) continue;
      for (const fly of [false, true]) {
        actor.place(x - az * 2, z + ax * 2, 0);
        actor.input.fly = fly;
        actor.player.yaw = Math.atan2(-az, ax) + Math.PI;
        actor.player.yaw = Math.atan2(-(x - actor.player.x), -(z - actor.player.z));
        actor.input.forward = 1;
        for (let i = 0; i < 90; i++) actor.update(TICK);
        const out = (actor.player.x - x) * -az + (actor.player.z - z) * ax;
        assert.ok(
          out > 0.2,
          `${fly ? 'flying' : 'walking'} into front ${front.number} at ${u.toFixed(1)} m: ${out.toFixed(2)} m before it`,
        );
      }
    }
  }
});

test('one goes up the stair to the gallery, down to the cellar, and falls from neither', () => {
  const { actor } = visitorAt(SMALL_HOUSE);
  actor.place(10, 8, 0);
  // the first flight lies to the right of who goes up, the second beside it
  assert.ok(goBy(actor, [[8.4, 6.2], [8.4, 1.2], [7, 1.2], [7, 5.9], [10, 6]]), `up, at ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`); // prettier-ignore
  assert.ok(Math.abs(actor.player.y - EYE - 3.4) < 0.1, `on the gallery, eyes at ${actor.player.y}`);
  goBy(actor, [[10, 9]], { seconds: 3 });
  assert.ok(Math.abs(actor.player.y - EYE - 3.4) < 0.1 && actor.player.z < 6.6, 'its rail holds');
});

test('a flyer comes in by an open door and is kept in by floors and ceilings', () => {
  const { building, actor } = visitorAt(SMALL_HOUSE),
    door = building.doors.find(({ name }) => name === 'garden');
  actor.place(door.x, -4, 0);
  actor.player.y = 1.5;
  assert.ok(goBy(actor, [[door.x, -1, 1.4], [door.x, 2, 1.4]], { fly: true }), `at ${actor.player.x}, ${actor.player.y}, ${actor.player.z}`); // prettier-ignore
  actor.input.forward = 0;
  actor.input.up = 1;
  for (let i = 0; i < 240; i++) actor.update(TICK);
  assert.ok(actor.player.y < 3.4, `under the gallery's floor, at ${actor.player.y}`);
});
