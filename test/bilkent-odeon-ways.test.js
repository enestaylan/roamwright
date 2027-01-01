import assert from 'node:assert/strict';
import test from 'node:test';
import towers from '../examples/bilkent/buildings/odeon-backstage.js';
import foyer, { around } from '../examples/bilkent/buildings/odeon.js';
import { CAMPUS_DRESS } from '../examples/bilkent/life/people.js';
import { behindRows } from '../examples/bilkent/odeon/behind.js';
import { odeonBody } from '../examples/bilkent/odeon/body.js';
import { CATS, LEADS, ORCHESTRA, SWALLOWS, dressStage } from '../examples/bilkent/odeon/dressing.js';
import { AT, BEHIND, HOUSE, LEVELS, STAIRS, THEATRE, rows } from '../examples/bilkent/odeon/figures.js';
import { ODEON_POSTS, odeonPeople } from '../examples/bilkent/odeon/life.js';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { placePrism } from '../geometry/premises/building-solids.js';
import { furnishedRoom } from '../geometry/premises/room-furniture.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createBirdFlight } from '../motion/animals/bird-flight.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createPosts } from '../motion/towns/at-posts.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { spacePosts, spaceStays } from '../motion/towns/standing-room.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { EYE, fittedPlan, goTo, visit } from './visit-building.js';

const SIDES = [1, -1],
  BODY = 0.28, // metres to each side of whoever walks
  STEP = 0.24, // the highest step one takes
  theatre = odeonBody().solids,
  field = createPrismField(theatre),
  placeAt = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius];

// Walks a line and tells each fault: where something bars it, where a step is too high or there is no floor.
function walk(line, from) {
  const faults = [];
  let feet = from;
  line.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = line[i],
      many = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.06));
    for (let k = 0; k <= many; k++) {
      const [x, z] = [x0 + ((x1 - x0) * k) / many, z0 + ((z1 - z0) * k) / many],
        level = field.ground(x + AT.x, z + AT.z, feet + 0.45 + AT.y) - AT.y,
        at = `${x.toFixed(2)}, ${z.toFixed(2)} at ${feet.toFixed(2)}`;
      if (Math.abs(level - feet) > STEP) faults.push(`a step of ${(level - feet).toFixed(2)} at ${at}`);
      feet = level;
      if (!field.clear(x + AT.x, z + AT.z, feet + AT.y, BODY)) faults.push(`barred at ${at}`);
    }
  });
  return { faults, feet };
}

// from the forecourt up the narrow stair, round behind the rows and in at the gallery's door
const upBehind = side => {
  const { line, door, start } = behindRows(side),
    centre = (door.from + door.to) / 2;
  return [[12, 45.55 * side], [4.9, 45.55 * side], [4.4, 46.9 * side], placeAt(start, BEHIND.radius + BEHIND.wide / 2), ...line(0).map(([x, , z]) => [x, z]).slice(0, -1), placeAt(centre, 46.9), placeAt(centre, 43.8)]; // prettier-ignore
};

for (const side of SIDES)
  test(`one walks from the forecourt up behind the rows, along the gallery and down to the round, and back, ${side > 0 ? 'south' : 'north'}`, () => {
    const up = upBehind(side),
      { door } = behindRows(side),
      centre = (door.from + door.to) / 2,
      stair = STAIRS.find(at => typeof at === 'number' && Math.abs(at - side * 0.93) < 0.01),
      along = Array.from({ length: 12 }, (_, i) => placeAt(centre + ((stair - centre) * i) / 11, 43.8)),
      down = Array.from({ length: 32 }, (_, i) => placeAt(stair, 43.8 - i)),
      whole = [...up, ...along, ...down],
      there = walk(whole, LEVELS.plaza);
    assert.deepEqual(there.faults.slice(0, 5), []);
    assert.ok(Math.abs(there.feet) < 0.5, `down on ${there.feet}`);
    assert.deepEqual(walk(whole.toReversed(), there.feet).faults.slice(0, 5), []);
  });

test('the stairs behind the rows have a rail to each hand and no drop beside them', () => {
  for (const side of SIDES) {
    const { line } = behindRows(side);
    for (const across of [-1.6, 1.6])
      for (const [x, y, z] of line(across))
        assert.ok(field.distance(x + AT.x, y + 0.6 + AT.y, z + AT.z) < 0.5, `nothing beside one at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});

test('the furnished theatre admits walkers and flyers at all nine thresholds and walkers up and down both backstage stairs', () => {
  // The lower pairs of facing doors join the foyer to the stairwells. The stage doors are one floor higher.
  const wings = towers.map(plan => {
      assert.deepEqual([plan.at, plan.y, plan.turn], [foyer.at, foyer.y, foyer.turn]);
      return fittedPlan(plan);
    }),
    local = placePrism({ at: foyer.at.map(v => -v), y: -foyer.y, turn: 0 }),
    { building, actor, land } = visit(foyer, around, [...theatre.map(local), ...wings.flatMap(w => w.solids)]),
    { player } = actor,
    doors = [building, ...wings.map(w => w.building)].flatMap(b => b.doors.filter(d => d.isOuter && !d.barred && d.b === null)),
    point = (d, out) => [d.x + out * d.nx, d.z + out * d.nz, d.y],
    reach = 1.1,
    tolerance = 0.08;
  land.y = LEVELS.under - LEVELS.foyer;
  function start([x, z, y], fly) {
    actor.input.fly = fly;
    actor.place(x, z, 0);
    player.y = y + EYE;
  }
  function cross([x, z, y], fly) {
    const reached = goTo(actor, [x, z], { fly, tolerance });
    assert.ok(
      reached && Math.abs(player.y - EYE - y) < 0.2,
      `${fly ? 'flying' : 'walking'} towards ${[x, z, y]}, stopped at ${[player.x, player.z, player.y - EYE]}`,
    );
  }
  assert.equal(doors.length, 9);
  assert.equal(doors.filter(d => d.name === 'stage').length, 2);
  for (const d of doors)
    for (const fly of [false, true])
      for (const side of SIDES) {
        start(point(d, side * reach), fly);
        cross(point(d, -side * (reach + tolerance)), fly);
      }
  for (const { building: wing } of wings) {
    const lower = wing.doors.find(d => d.name === 'foyer'),
      upper = wing.doors.find(d => d.name === 'stage'),
      { from, to, y1 } = wing.stairs[0].flights[0],
      // Turn back between the rail of the well and the cases along the long wall.
      beside = Math.sign(upper.z) * 9.55,
      route = [
        point(lower, reach),
        [from[0] - 0.5, from[1], lower.y],
        [to[0] + 0.52, to[1], y1],
        [to[0] + 0.52, beside, y1],
        [from[0] - 0.7, beside, y1],
        [7.6, upper.z, y1],
        point(upper, reach),
      ];
    start(route[0], false);
    for (const step of [...route.slice(1), ...route.toReversed().slice(1)]) cross(step, false);
  }
});

test('nobody about at the Odeon walks through a tower, a rail or the steps', () => {
  for (const seed of [0, 404]) {
    const parts = odeonPeople(() => AT.y - 3.8),
      posts = spacePosts(ODEON_POSTS, parts[1]);
    spaceStays(parts, { reserved: posts.flatMap(({ spots }) => spots.map(([x, z]) => ({ x, z }))) }).forEach((part, i) => {
      const people = createPlacePeople({ ...part, seed: part.seed + seed, hour: 10.5 });
      for (let frame = 0; frame < 2400; frame++) {
        people.update(1 / 30, 10.5 + frame / 108000);
        if (frame % 10) continue;
        for (const { out, role, ax, az, ground } of people.figures)
          if (out && role !== 'sit')
            assert.ok(
              field.clear(ax, az, ground + 0.5, 0.12),
              `part ${i}: somebody is in something at ${(ax - AT.x).toFixed(2)}, ${(az - AT.z).toFixed(2)}`,
            );
      }
    });
  }
});

test('both cats cross level paving and even the outermost swallow clears the towers', () => {
  for (const { places } of CATS) {
    const { faults, feet } = walk(
      places.map(({ x, z }) => [x - AT.x, z - AT.z]),
      LEVELS.plaza,
    );
    assert.deepEqual(faults.slice(0, 3), []);
    assert.ok(Math.abs(feet - LEVELS.plaza) < 0.01);
  }
  const { x1, z0, z1 } = HOUSE.tower,
    kind = birdKind('swallow'),
    random = mulberry32(83);
  for (const { count, x, y, z, wide, deep } of SWALLOWS) {
    const flight = createBirdFlight({ count, kind, size: 1, random }),
      across = Math.abs(z - AT.z),
      toTower = Math.hypot(x - AT.x - x1, Math.max(0, z0 - across, across - z1));
    assert.ok(toTower > flight.wide(wide) + kind.span / 2);
    assert.ok(y - deep - flight.bobOf(deep) > AT.y + LEVELS.plaza + 2);
  }
});

test('the student rehearses on the stool at the keys, with both crews clear of the grand', () => {
  const [, hall] = odeonPeople(() => AT.y + LEVELS.plaza),
    posts = spacePosts(ODEON_POSTS, hall),
    staff = createPosts({ posts, seed: 9, hour: 11, heightAt: hall.heightAt }),
    player = staff.figures.find(f => f.at === 'piano'),
    { solids } = atOnce(furnishedRoom({ open: { ...foyer, ...around } })),
    stage = AT.y + LEVELS.stage,
    furniture = createPrismField(solids);
  assert.equal(staff.figures.length, 5);
  assert.ok(CAMPUS_DRESS.characters.some(({ name }) => name === player.look));
  assert.equal(player.role, 'sit');
  assert.equal(player.ground, stage);
  const x = player.ax - AT.x,
    z = player.az - AT.z,
    floor = stage - foyer.y;
  assert.equal(player.yaw, 0);
  assert.ok(Math.abs(furniture.distance(x, floor + 0.35, z + 0.17)) < 0.025, 'cushion');
  assert.ok(Math.abs(furniture.distance(x, floor + 0.72, z + player.table)) < 0.04, 'key edge');
  for (const solid of solids) {
    assert.ok(Math.abs(solid.y0 - floor) < 0.001);
    for (const [u, v] of solid.points) {
      assert.ok(field.clear(AT.x + u, AT.z + v, stage + 0.04, BODY), 'no other furniture');
      assert.ok(!hall.obstacles.clear(AT.x + u, AT.z + v, stage + 0.04, 0.06), 'walkers see it too');
    }
  }
  for (const { spots, rest, y } of posts) {
    if (rest === 'sit') continue;
    for (const [a, b] of spots)
      for (const [c, d] of spots)
        for (let i = 0; i <= 20; i++) {
          const u = a + ((c - a) * i) / 20,
            v = b + ((d - b) * i) / 20;
          assert.ok(furniture.clear(u - AT.x, v - AT.z, y - foyer.y, BODY));
          assert.ok(Math.abs(field.ground(u, v, y + 0.1) - y) < 0.02, 'crew on the floor');
        }
  }
  for (const [hour, count] of [
    [8, 2],
    [9, 5],
    [17, 3],
    [18, 0],
    [10, 5],
  ]) {
    staff.update(1 / 30, hour);
    assert.equal(staff.figures.filter(f => f.home > 0).length, count);
    assert.equal(player.home > 0, hour >= 9 && hour < 18);
    assert.equal(player.role, 'sit');
    assert.equal(player.at, 'piano');
  }
});

test('the evening concert uses the existing people, their chairs and scores, with a view down from half the rows', () => {
  const [, hall] = odeonPeople(() => AT.y + LEVELS.plaza),
    crowd = createPlacePeople({ ...hall, hour: 19.5 }),
    { seats } = rows(),
    looks = new Set([...CAMPUS_DRESS.looks, ...CAMPUS_DRESS.characters].map(look => look.name)),
    stands = [],
    taken = new Set(),
    booked = new Map(),
    [lead] = crowd.figures,
    near = (a, b) => Math.abs(a - b) < 1e-5;
  dressStage({
    stand: thing => {
      if (thing.kind === 'musicStand') stands.push(thing);
    },
  });
  assert.equal(crowd.told().staying, hall.count);
  assert.equal(lead.at, 'conduct');
  assert.deepEqual([lead.ax, lead.az, lead.yaw], [AT.x + LEADS[0], AT.z + LEADS[1], Math.PI / 2]);
  for (const figure of crowd.figures) {
    const { ax, az, yaw, ground, perch, at, look } = figure,
      x = ax - AT.x,
      z = az - AT.z,
      sx = Math.sin(yaw),
      sz = Math.cos(yaw),
      faces = (px, pz, ahead) => near(px, x + ahead * sx) && near(pz, z + ahead * sz);
    assert.ok(looks.has(look), look);
    assert.ok(figure.out && figure.sheltered);
    if (at === 'listen') {
      const seat = seats.find(p => faces(p.x, p.z, 0.2) && near(p.y + AT.y, ground - perch) && near(p.yaw, yaw));
      assert.ok(seat, `no seat at ${x},${z}`);
      const { row } = seat,
        group = booked.get(row) ?? [];
      assert.ok(group.length < 3 && group.every(other => Math.hypot(other.x - seat.x, other.z - seat.z) > 0.5));
      if (group.length) assert.ok(Math.hypot(group.at(-1).x - seat.x, group.at(-1).z - seat.z) < 0.65, `aisle in group on row ${row}`);
      group.push(seat);
      booked.set(row, group);
      for (const stair of STAIRS) {
        if (typeof stair !== 'number' && (row < stair.rows[0] || row > stair.rows[1])) continue;
        const angle = typeof stair === 'number' ? stair : stair.at;
        assert.ok(Math.abs(x * Math.sin(angle) + z * Math.cos(angle)) > THEATRE.stairWide / 2 + 0.23, `on stair at row ${row}`);
      }
      // Eye to head, testing against the actual walls and booth.
      const y = ground + 1.16;
      for (let step = 0; step <= 400; step++) {
        const t = step / 400;
        assert.ok(
          field.distance(ax + (lead.ax - ax) * t, y + (lead.ground + 1.6 - y) * t, az + (lead.az - az) * t) > 0.04,
          `blocked from row ${row} at ${t}`,
        );
      }
    } else {
      assert.ok(near(ground - perch, AT.y + LEVELS.stage));
      if (figure !== lead) {
        assert.equal(at, 'violin');
        const chair = ORCHESTRA.find(([cx, cz, turn]) => faces(cx, cz, 0.14) && near(turn, yaw));
        assert.ok(chair && !taken.has(chair));
        taken.add(chair);
        assert.ok(faces(...LEADS, Math.hypot(LEADS[0] - x, LEADS[1] - z)));
      }
      assert.ok(
        stands.some(s => faces(s.x, s.z, figure === lead ? 0.87 : 1.07)),
        `missing score at ${x},${z}`,
      );
    }
  }
  assert.equal(taken.size, 14);
  assert.equal(booked.size, 15);
  crowd.update(0.1, 22);
  assert.ok(crowd.figures.every(f => f.at !== 'conduct' && f.at !== 'violin'));
});
