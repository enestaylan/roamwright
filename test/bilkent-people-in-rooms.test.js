import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS } from '../examples/bilkent/buildings.js';
import ankuva from '../examples/bilkent/buildings/ankuva.js';
import center from '../examples/bilkent/buildings/center.js';
import { kiosk } from '../examples/bilkent/ankuva/dining.js';
import market, { around } from '../examples/bilkent/buildings/meteksan.js';
import { HOUSES_WITH_PEOPLE, INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { CAMPUS_DRESS } from '../examples/bilkent/life/people.js';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { createCrowdDresser } from '../geometry/people/crowd-dresser.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { solidsAround } from '../geometry/premises/around-house.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { createFootRoutes, footNet, islandsOf, waysOnFoot } from '../motion/towns/foot-net.js';
import { createPosts } from '../motion/towns/at-posts.js';
import { bowlingSize } from '../geometry/props/bowling-lanes.js';
import { houseGames } from '../motion/towns/house-movers.js';
import { createHousePeople, houseJobs, housePosts, standHousePeople } from '../motion/towns/house-people.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { peopleIndoors, readIndoors } from '../motion/towns/people-indoors.js';
import { restOfHouse } from '../motion/towns/rest-of-house.js';
import { wrongIndoors } from './house-walls-check.js';

// Places no way leads to yet, by the house and the part of a storey; may only fall. The stand of the sports hall is entered from the storey above.
const UNREACHED = { 'sports-hall 0': 201 };

// Places no way leads to yet, by the house and the part of a storey; may only fall. The stand of the sports hall is entered from the storey above.
const UNREACHED = { 'sports-hall 0': 201 };

test('whoever is told of in a house of Bilkent can walk to the seat: no room is left empty for want of a way', async () => {
  for (const [file, rows] of Object.entries(INDOORS_HERE)) {
    const { default: told } = await import(`../examples/bilkent/buildings/${file}.js`),
      plans = [told].flat(), // a file may hold two houses, and then its rows are a list for each
      parts = plans.flatMap((plan, i) => peopleIndoors(readBuilding(plan), Array.isArray(told) ? rows[i] : rows, { seed: 7 }));
    parts.forEach(({ ways, stays, heightAt }, i) => {
      const net = footNet(waysOnFoot(ways, heightAt)), // as those who walk them have them
        { nearest } = createFootRoutes(net),
        islands = islandsOf(net),
        cut = stays.filter(({ spots, by }) => islands.of[nearest(...(by?.[0] ?? [spots[0].x, spots[0].z])).link] !== islands.most);
      assert.ok(
        cut.length <= (UNREACHED[`${file} ${i}`] ?? 0),
        `${file}, storey part ${i}: ${cut.length} of ${stays.length} places cannot be reached`,
      );
    });
  }
});

test('nobody in a house of Bilkent comes through a wall, over a rail or to where the floor of their storey is open', () => {
  const read = new Set(HOUSES_READ.map(({ name }) => name)),
    others = Object.entries(INDOORS_HERE)
      .filter(([file]) => !read.has(file))
      .flatMap(([file, rows]) => {
        const { default: told } = BUILDINGS[file];
        return [told].flat().map((plan, i) => ({ name: file, plan, rows: Array.isArray(told) ? rows[i] : rows }));
      });
  for (const { name, plan, rows, usual } of [...HOUSES_READ, ...others]) {
    const building = readBuilding(plan),
      all = usual ? [...rows, ...restOfHouse(building, rows, usual, 7)] : rows;
    assert.deepEqual(wrongIndoors(building, readIndoors(building, all, { seed: 7 })), [], name);
  }
});

test('shoppers walking from the market to the café pass clear of terrace furniture', () => {
  const { along } = INDOORS_HERE.meteksan.find(row => row.along),
    outside = along.find(line => line.some(([x]) => x > 0)),
    start = Math.min(...around.aprons.at(-1).outline.map(([, z]) => z)),
    obstacles = solidsAround(
      { outline: market.outline },
      { things: around.things, parasols: around.parasols },
      { wovenChair: [0.6, 0.58], pottedPlant: [0.55, 0.55] },
    );
  // Clip the shopping route to the terrace, leaving shoulder room on either side.
  const walk = outside.slice(1).flatMap(([x, z], i) => {
    const [a, b] = outside[i];
    if (Math.max(z, b) < start) return [];
    const from = Math.max(start, b),
      to = Math.max(start, z);
    return [rectangleCorners((a + x) / 2, (from + to) / 2, 1.2, Math.hypot(x - a, to - from), Math.atan2(x - a, to - from))];
  });
  assert.ok(walk.length >= 2);
  for (const { points } of obstacles) for (const strip of walk) assert.ok(!rectanglesOverlap(points, strip), JSON.stringify(points));
});

test('Ankuva keeps a customer and seller on opposite sides of the Jolly desk and two seats in Lokal', () => {
  const plan = { ...ankuva, at: [0, 0], turn: 0, y: 0 },
    house = HOUSES_WITH_PEOPLE.find(({ name }) => name === 'ankuva'),
    [floor] = peopleIndoors(
      readBuilding(plan),
      house.rows.filter(({ room }) => room === 'hall' || room === 'lokal'),
      { seed: 7 },
    ),
    [[cx, cz]] = kiosk.find(({ thing }) => thing === 'swivelChair').places,
    [[x, z]] = floor.posts[0].spots,
    [customer] = floor.stays.filter(({ rest }) => rest === 'wait').flatMap(({ spots }) => spots);
  assert.equal(floor.posts.length, 1);
  assert.equal(floor.posts[0].look, 'seller');
  assert.ok(Math.hypot(cx - x, cz - z) > 0.85);
  assert.ok(customer.z < 37.4 && z > 38.15 && Math.abs(customer.x - x) < 0.5);
  const seats = floor.stays.filter(({ rest }) => rest === 'sit').flatMap(({ spots }) => spots);
  assert.equal(seats.length, 2);
  assert.ok(seats.every(({ x, z }) => x > 39 && x < 51 && z > 42.5 && z < 49));
  assert.equal(doorsOut(plan).length, 4);
});

test('both malls staff their counters, keep families together on the walks and close at night', async () => {
  for (const [file, building] of Object.entries({ ankuva, center })) {
    const plan = { ...building, at: [0, 0], turn: 0, y: 0 },
      houses = HOUSES_WITH_PEOPLE.filter(h => (h.file ?? h.name) === file).map(h => ({ middle: [65, 35], reach: 160, ...h, plan })),
      read = houseJobs(houses)['people indoors'],
      floors = new Map(houses.map(h => [h.name, read(h.name)])),
      workers = { pooled: () => true, run: (_, name) => floors.get(name) },
      posts = housePosts(houses);
    for (const house of houses) {
      const parts = floors.get(house.name),
        fitted = parts.flatMap(part => part.posts);
      assert.ok(parts.reduce((sum, part) => sum + part.count, 0) <= house.most, house.name);
      assert.equal(new Set(fitted.map(post => JSON.stringify([post.y, ...post.spots[0].slice(0, 2)]))).size, fitted.length);
      for (const [look, n] of Object.entries(house.teachers ?? {})) assert.equal(fitted.filter(p => p.look === look).length, n, house.name);
      if (house.name === 'center') assert.equal(parts.flatMap(part => part.queues).length, 1);
      if (house.name === 'market') assert.equal(parts.flatMap(part => part.queues).length, 2);
    }
    let noon;
    for (const hour of [12, 6, 10, 20, 23]) {
      const movers = createHousePeople(houses, { workers, hour });
      await Promise.all(movers.map(m => m.ready));
      const staff = createPosts({ posts, hour, heightAt: () => 0 });
      for (const m of [...movers, staff]) m.update(0.06, hour);
      const visible = m => m.figures.filter(p => p.out > 0),
        people = [...movers, staff].flatMap(visible);
      if (hour === 12) {
        noon = people.length;
        assert.ok(noon >= 12 && noon <= (file === 'ankuva' ? 22 : 24), file + ' ' + noon);
        assert.ok(people.filter(p => p.look === 'seller').length >= 2);
        if (file === 'center') assert.equal(people.filter(p => p.look === 'cashier').length, 2);
        const families = movers.filter((_, i) => houses[i].looks);
        assert.equal(families.length, file === 'ankuva' ? 2 : 1);
        for (const family of families) {
          const pair = visible(family);
          assert.equal(pair.length, 2);
          assert.equal(pair[0].ground, pair[1].ground);
          assert.ok(Math.hypot(pair[0].ax - pair[1].ax, pair[0].az - pair[1].az) < 2);
        }
        // The entrance turn, a passing family and the first two places in the coffee line.
        const pairs = people.flatMap((p, i) =>
          people
            .slice(i + 1)
            .filter(q => Math.abs(p.ground - q.ground) < 0.6)
            .map(q => [p, q]),
        );
        for (let frame = 0; frame < 240; frame++) {
          for (const m of movers) m.update(1 / 60, hour);
          for (const [p, q] of pairs) {
            if (!(p.speed > 0 || q.speed > 0) || !p.out || !q.out) continue;
            const gap = Math.hypot(p.ax - q.ax, p.az - q.az);
            assert.ok(gap > 0.4, file + ' at frame ' + frame + ' gap ' + gap);
          }
        }
        if (file === 'center') {
          const queue = movers[houses.findIndex(h => h.name === file)].told().find(part => part.queueing > 0);
          assert.equal(queue?.queueing, 2, 'the first customer stays for service');
        }
        for (const door of doorsOut(plan))
          for (const m of movers) assert.ok(m.visibleFrom({ x: door.x + 2 * door.nx, z: door.z + 2 * door.nz, y: door.y + 1.7 }, null));
      } else if (hour === 6 || hour === 23) assert.equal(people.length, 0);
      else assert.ok(people.length > 0 && people.length < noon, file + ' at ' + hour + ' has ' + people.length);
    }
  }
});

test('Rollhouse plays the two open decks with the spectator behind the step', () => {
  const plan = { ...ankuva, at: [0, 0], turn: 0, y: 0 },
    { rows, games } = HOUSES_WITH_PEOPLE.find(h => h.name === 'ankuva'),
    room = readBuilding(plan).rooms.find(r => r.name === 'bowling'),
    pairs = room.told.things.filter(t => t.thing === 'bowlingPair' && t.right?.length === 0),
    { deck, deep, axis } = bowlingSize(),
    players = houseGames(plan, games, 12),
    { looks, byRole } = todaysCrowd(CAMPUS_DRESS),
    wardrobe = createCrowdDresser({ looks, byRole }).dress({ kind: 'city' });
  assert.equal(players.length, 2);
  assert.deepEqual(
    pairs.map(p => p.first + 1),
    [6, 16],
  );
  for (const [i, game] of players.entries()) {
    const [[x, z]] = pairs[i].places,
      kit = wardrobe.lookOf(game.figures[0], i, (index, salt, list) => list[index % list.length]);
    assert.ok(byRole.sport.includes(looks[kit][0]));
    assert.ok(game.visibleFrom({}, plan, () => true));
    assert.ok(!game.visibleFrom({}, plan, () => false));
    assert.ok(!game.visibleFrom({ x: -10, y: 1, z: -10 }, null));
    for (let frame = 0; frame < 960; frame++) {
      game.update(1 / 60, 12);
      const player = game.figures[0];
      assert.equal(player.ground, room.y + deck);
      if (!game.ball.inHand && player.play.reach > 0) {
        assert.equal(game.ball.roll, 0);
        assert.ok(player.play.time <= -3.5);
      }
      assert.ok(player.az > z + deep / 2 && player.az < 34.8);
      assert.ok(player.ax - x > 0.55 && player.ax - x < axis);
    }
    assert.ok(game.ball.bounces > 0);
    game.update(1 / 60, 23);
    assert.equal(game.figures[0].out, 0);
  }
  const spectators = standHousePeople(
    plan,
    rows.filter(r => r.room === 'bowling'),
    { hour: 12, seed: 7 },
  );
  const seats = spectators.flatMap(m => m.figures).filter(p => p.role === 'sit');
  assert.equal(seats.length, 1);
  const [guest] = seats,
    chairs = room.told.things.filter(t => t.thing === 'shellChair').flatMap(t => t.places);
  assert.ok(guest.az > 34.8 && Math.abs(guest.ground - room.y) < 0.01);
  assert.ok(chairs.some(([x, z, yaw]) => Math.hypot(guest.ax - x, guest.az - z) < 0.12 && Math.cos(guest.yaw - yaw) > 0.99));
});
