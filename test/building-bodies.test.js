import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bodyOfOutline, bodyOfPlan, createWayIn, WAY_IN } from '../runtime/towns/building-bodies.js';

const EYE = 1.7,
  FRAME = 1 / 60,
  WALK = 4.5,
  FLY = 46;
const HOUSE = { hx: 5, hz: 4, high: 6 };

// A street with houses whose walls stop a walker half a metre off and no flight, and a visitor who goes the way they want.
function street(houses, { x = 0, y = EYE, z = 30, flying = false } = {}) {
  const buildings = houses.map(({ enter = 'inside', land = 'town', plans, doors }) => {
    const building = { land, enter, doors: [], armed: false, left: 0, pushed: 0 };
    for (const door of doors)
      building.doors.push({ open: true, y: 0, bodies: plans.map(plan => bodyOfPlan(plan, 0, 0, 0)), rearm: undefined, ...door });
    return building;
  });
  const player = { x, y, z, vx: 0, vy: 0, vz: 0 },
    want = { x: 0, y: 0, z: 0 },
    way = createWayIn({ player, wish: out => Object.assign(out, want), eyeHeight: EYE }),
    walls = houses.flatMap(house => house.plans);
  let now = 0;
  const t = { buildings, player, way, flying };
  t.stop = (px, pz) => walls.some(b => Math.abs(px - (b.x ?? 0)) < b.hx + 0.5 && Math.abs(pz - (b.z ?? 0)) < b.hz + 0.5);
  t.frame = () => {
    now += FRAME;
    return way.step(buildings, 'town', now, t.flying);
  };
  t.go = (wx, wy, wz, seconds, pace = t.flying ? FLY : WALK) => {
    const length = Math.hypot(wx, wy, wz) || 1;
    Object.assign(want, { x: wx / length, y: wy / length, z: wz / length });
    for (let left = seconds; left > 0; left -= FRAME) {
      const nx = player.x + want.x * pace * FRAME,
        nz = player.z + want.z * pace * FRAME,
        free = t.flying || !t.stop(nx, nz),
        slides = !free && !t.stop(nx, player.z),
        slidesZ = !free && !slides && !t.stop(player.x, nz);
      player.vx = free || slides ? want.x * pace : 0;
      player.vz = free || slidesZ ? want.z * pace : 0;
      player.vy = t.flying ? want.y * pace : 0;
      player.x += player.vx * FRAME;
      player.y += player.vy * FRAME;
      player.z += player.vz * FRAME;
      const door = t.frame();
      if (door) return door;
    }
    return null;
  };
  t.set = (px, py, pz) => {
    Object.assign(player, { x: px, y: py, z: pz, vx: 0, vy: 0, vz: 0 });
    return t.frame();
  };
  t.frame();
  return t;
}
const one = (options, at) => street([{ plans: [HOUSE], doors: [{ id: 'front', x: 0, z: 5, ...options }] }], at);

test('walking into any side of a building goes in, after a push', () => {
  for (const [x, z] of [
    [0, 12],
    [0, -12],
    [13, 0],
    [-13, 0],
  ]) {
    const t = one({}, { x, z }),
      reach = (Math.hypot(x, z) - (x ? HOUSE.hx : HOUSE.hz) - WAY_IN.near) / WALK;
    assert.equal(t.go(-x, 0, -z, reach + WAY_IN.hold * 0.7), null, 'not at a touch');
    assert.equal(t.go(-x, 0, -z, 1)?.id, 'front');
  }
});

test('brushing along a wall takes nobody in', () => {
  const t = one({}, { x: -15, z: 5 });
  assert.equal(t.go(1, 0, 0, 6), null); // straight past it
  t.set(-15, EYE, 5);
  assert.equal(t.go(1, 0, -0.9, 8), null); // leaning into it all the way
  const u = one({}, { x: 0, z: 12 });
  for (let i = 0; i < 6; i++) {
    assert.equal(u.go(0, 0, -1, i ? 0.25 : 1.3), null); // bumping into it
    assert.equal(u.go(1, 0, 0, 0.1), null);
  }
});

test('flying through a wall or the roof goes in, however fast', () => {
  for (const pace of [6, FLY, 150, 900]) {
    const wall = one({}, { x: 1, y: 3, z: 40, flying: true });
    assert.equal(wall.go(0, 0, -1, 80 / pace, pace)?.id, 'front', `a wall at ${pace} m/s`);
    const roof = one({}, { x: 1, y: 40, z: 1, flying: true });
    assert.equal(roof.go(0, -1, 0, 37 / pace, pace)?.id, 'front', `the roof at ${pace} m/s`);
  }
});

test('flying close over a roof or along a wall takes nobody in', () => {
  const over = one({}, { x: -30, y: HOUSE.high + 0.3, z: 0, flying: true });
  assert.equal(over.go(1, 0, 0, 1.4), null);
  const skims = one({}, { x: -30, y: HOUSE.high - 0.4, z: 0, flying: true });
  assert.equal(skims.go(1, 0, 0, 1.4), null);
  const beside = one({}, { x: -30, y: 3, z: HOUSE.hz + 0.2, flying: true });
  assert.equal(beside.go(1, 0, 0, 1.4), null);
});

test('a flight pressed against a roof that holds it goes in', () => {
  const t = one({}, { x: 0, y: HOUSE.high + EYE, z: 0, flying: true });
  assert.equal(t.go(0, -1, 0, 0.3, 0), null);
  assert.equal(t.go(0, -1, 0, 0.3, 0)?.id, 'front');
});

test('whoever appears in or beside a building stays where they are until they have been clear of it', () => {
  const t = one({}, { x: 0, y: 3, z: 0, flying: true });
  assert.equal(t.go(0, 0, 1, 0.05, 20), null); // set down inside, and moving there
  t.set(0, 3, 40);
  assert.equal(t.set(0, 3, 0), null); // a jump on the map
  assert.equal(t.go(1, 0, 0, 0.05, 20), null);
  t.set(0, 3, HOUSE.hz + 1);
  assert.equal(t.go(0, 0, -1, 0.1, 20), null); // set down against the wall
  t.go(0, 0, 1, 0.5, 20);
  assert.equal(t.go(0, 0, -1, 1, 20)?.id, 'front'); // gone away and come back
});

test('coming out does not go back in at once, with the keys still held', () => {
  const t = one({}, { x: 0, z: 12 });
  assert.ok(t.go(0, 0, -1, 3));
  t.way.disarm();
  t.set(0, EYE, 7.4);
  assert.equal(t.go(0, 0, -1, 3), null);
  t.go(0, 0, 1, 1.2); // about five metres away: still near the house they left
  assert.equal(t.go(0, 0, -1, 3), null);
  t.go(0, 0, 1, 2.5);
  assert.equal(t.go(0, 0, -1, 4)?.id, 'front');
});

test('a shut door leaves its building shut, and opening it takes in nobody already within', () => {
  const t = one({ open: false }, { x: 0, y: 3, z: 40, flying: true });
  assert.equal(t.go(0, 0, -1, 0.85), null);
  assert.ok(Math.abs(t.player.z) < HOUSE.hz);
  t.buildings[0].doors[0].open = true;
  assert.equal(t.go(0, 0, -1, 0.05, 6), null);
});

test('the nearest open door takes them in, of one building or of two that share their walls', () => {
  const doors = [
    { id: 'front', x: 0, z: 5 },
    { id: 'back', x: 0, z: -5 },
  ];
  const go = (houses, z) => street(houses, { z }).go(0, 0, -z, 9)?.id;
  assert.deepEqual(
    [12, -12].map(z => go([{ plans: [HOUSE], doors }], z)),
    ['front', 'back'],
  );
  const two = doors.map(door => ({ plans: [HOUSE], enter: door.id, doors: [door] }));
  assert.deepEqual(
    [12, -12].map(z => go(two, z)),
    ['front', 'back'],
  );
  doors[0].open = false;
  assert.equal(go([{ plans: [HOUSE], doors }], 12), 'back');
});

test('a panel starts a push afresh, and another land has no buildings here', () => {
  const t = one({}, { x: 0, z: 12 });
  assert.equal(t.go(0, 0, -1, 1.7), null);
  t.way.rest(100);
  t.buildings[0].land = 'hills';
  assert.equal(t.go(0, 0, -1, 3), null);
});

test('an outline makes a body on its outermost corners, and a hatch or a frame makes none', () => {
  const wall = (x0, z0, x1, z1, y) => [x0, y, z0, x1, y, z1];
  const box = (hx, hz, low, high) =>
    [low, high].flatMap(y =>
      [wall(-hx, -hz, hx, -hz, y), wall(hx, -hz, hx, hz, y), wall(hx, hz, -hx, hz, y), wall(-hx, hz, -hx, -hz, y)].flat(),
    );
  const body = bodyOfOutline([...box(5, 4, 2, 8), ...box(1, 1, 8, 12)], 1);
  assert.deepEqual([body.corners.length, body.low, body.high, body.half], [8, 1, 12, 4]);
  assert.equal(bodyOfOutline(box(1, 1, 2, 2.4)), null);
  assert.equal(bodyOfOutline(box(2, 0.2, 0, 4)), null);
  assert.equal(bodyOfOutline([]), null);
  const drum = bodyOfPlan({ x: 3, r: 2, high: 9 }, 10, 20, 5);
  assert.ok(Math.abs(drum.x - 13) < 1e-9 && Math.abs(drum.radius - 2) < 1e-9);
  assert.deepEqual([drum.low, drum.high], [5, 14]);
});
