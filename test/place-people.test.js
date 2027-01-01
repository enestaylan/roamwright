import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tableWithChairs } from '../geometry/rooms/cafe-tables.js';
import { createPosts } from '../motion/towns/at-posts.js';
import { terraceGuests } from '../motion/towns/terrace-guests.js';
import { createFootRoutes, footNet, joinWays, ledToStreets } from '../motion/towns/foot-net.js';
import { keptBefore } from '../motion/towns/kept-free.js';
import { layPlaces } from '../motion/towns/place-layout.js';
import { lessonHours, shareAt } from '../motion/towns/place-hours.js';
import { mulberry32 } from '../math/numbers/random.js';
import { PLACE_PEOPLE, createPlacePeople } from '../motion/towns/place-people.js';
import { spaceStays } from '../motion/towns/standing-room.js';
import { partiesOf } from '../motion/towns/place-parties.js';
import { onBench, onRoundSteps, pictureOf, ringOf, rowAlong, strewn } from '../motion/towns/place-spots.js';

test('friends stand at different distances, turned into the conversation even when only two arrive', () => {
  for (const count of [2, 3]) {
    const distances = new Set(),
      angles = new Set();
    for (let x = 0; x < 24; x++) {
      const options = { x, z: 4, count, wide: 0.55, turn: 1.4, rest: 'talk' },
        { spots } = ringOf(options);
      assert.deepEqual(spots, ringOf(options).spots);
      assert.notDeepEqual(spots, ringOf({ ...options, seed: 8 }).spots);
      assert.equal(spots.length, count);
      assert.ok(Math.abs(spots.reduce((sum, p) => sum + p.x - x, 0)) < 1e-9);
      assert.ok(Math.abs(spots.reduce((sum, p) => sum + p.z - 4, 0)) < 1e-9);
      const sides = [];
      for (const a of spots) {
        assert.ok(Math.hypot(a.x - x, a.z - 4) <= options.wide + 1e-9);
        angles.add(a.yaw.toFixed(2));
        for (const b of spots) {
          if (a === b) continue;
          const dx = b.x - a.x,
            dz = b.z - a.z,
            distance = Math.hypot(dx, dz);
          assert.ok(distance > 0.73);
          assert.ok((dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / distance > 0.5);
          sides.push(distance);
          distances.add(distance.toFixed(2));
        }
      }
      if (count === 3) assert.ok(Math.max(...sides) - Math.min(...sides) > 0.04);
    }
    assert.ok(distances.size > 8 && angles.size > 12);
  }
  const fixed = { x: 0, z: 1, count: 2, wide: 1, rest: 'sit' };
  assert.deepEqual(ringOf({ ...fixed, rest: 'talk', informal: false }).spots, ringOf(fixed).spots);
  assert.deepEqual(ringOf(fixed).spots[0], { x: 0, z: 0, yaw: 0 });
  assert.deepEqual(ringOf({ ...fixed, count: 1, rest: 'talk' }).spots[0], { x: 0, z: 0, yaw: 0 });
});

test('friends keep the full reservation until every neighbour has a place', () => {
  const options = { x: 0, z: 1, count: 2, wide: 0.55, rest: 'talk' },
    near = ringOf({ ...options, z: 3.28, informal: false }),
    fit = (informal, isFree = () => true) => {
      const stays = [ringOf({ ...options, informal }), near];
      return spaceStays([{ ways: [], stays, heightAt: () => 0, isFree }])[0].stays;
    },
    [regular, neighbour] = fit(false),
    [friends, beside] = fit('after');
  assert.notDeepEqual(neighbour.spots, near.spots);
  assert.deepEqual(beside, neighbour);
  assert.notDeepEqual(friends.spots, regular.spots);
  assert.deepEqual(fit('after', (x, z) => z > 0.5)[0].spots, regular.spots);
});

const DAY = { out: lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9 }), stay: 0.6 },
  square = own =>
    createPlacePeople({
      ways: [
        { line: [[-40, 0], [0, 0], [40, 0]], width: 5 },
        { line: [[0, 0], [0, 40]], width: 4 },
      ],
      doors: [{ x: -40, z: -6, yaw: 0 }, { x: 40, z: 6, yaw: Math.PI }, { x: 0, z: 44, yaw: Math.PI }],
      stays: [
        ringOf({ x: 6, z: 9, count: 4, rest: 'cross', at: { chat: 3, eat: 1 } }),
        ringOf({ x: -6, z: 6, count: 3, rest: 'talk', wide: 0.6 }),
        ...rowAlong({ line: [[-30, 4], [-12, 4]], y: 0.45, perch: 0.45, rest: 'ground', at: { read: 1, phone: 1 } }),
        ...strewn({ area: [[8, 8], [36, 8], [36, 36], [8, 36]], count: 16, seed: 2 }),
      ],
      queues: [{ line: [[-3, -4], [-12, -4]], serves: 8 }],
      heightAt: () => 0,
      ...{ count: 120, hour: 12, day: DAY, ...own },
    }); // prettier-ignore

test('the shortest way is found through a net, there and back', () => {
  const net = footNet([{ line: [[0, 0], [40, 0]] }, { line: [[40, 0], [40, 30]] }, { line: [[0, 0], [0, 90], [40, 30]] }]), // prettier-ignore
    { nearest, route } = createFootRoutes(net),
    [from, to] = [nearest(2, 1), nearest(41, 28)],
    long = legs => legs.reduce((sum, { link, from: a, to: b }) => sum + Math.abs(b - a) * net.links[link].length, 0);
  assert.ok(Math.abs(long(route(from, to)) - 66) < 1e-6);
  assert.ok(Math.abs(long(route(to, from)) - 66) < 1e-6);
  assert.deepEqual(route(from, { ...from, share: 0.5 }).length, 1);
});

test('a tour can use the paths between stops without entrances, but an arriving crowd needs doors', () => {
  const stops = [4, 16].map(x => ringOf({ x, z: 2, count: 3, rest: 'talk' })),
    layout = {
      ways: [
        {
          line: [
            [0, 0],
            [20, 0],
          ],
          width: 4,
        },
      ],
      heightAt: () => 0,
      doors: null,
      stays: stops,
    },
    tour = layPlaces(layout);
  assert.equal(tour.stayPlaces.length, 2);
  assert.deepEqual(tour.doorways, []);
  assert.throws(() => layPlaces({ ...layout, doors: [] }), /two or more/);
  assert.throws(() => layPlaces({ ...layout, roundTrips: true }), /one door/);
});

test('after drops split a path, walkers use the longest stretch with enough permanent doors', () => {
  const path = {
      ways: [
        {
          line: [
            [0, 0],
            [120, 0],
          ],
        },
      ],
      heightAt: x => (x < 60 ? 0 : x < 100 ? 2 : 4),
    },
    door = x => ({ x, z: 0 }),
    stops = (doors, visits = {}) => layPlaces({ ...path, doors, ...visits }).doorways.map(({ told }) => told.x);
  assert.deepEqual(stops([door(0), { ...door(20), isOpen: () => true }, door(65), door(95), door(105), door(119)]), [65, 95]);
  assert.deepEqual(stops([door(105)], { roundTrips: true, stays: [ringOf({ x: 112, z: 2, count: 2, rest: 'talk' })] }), [105]);
  assert.throws(() => square({ ...path, doors: [door(0), door(65), door(105)], stays: [], queues: [] }), /no way leads/);
});

test('a path that ends at the kerb leads on to the middle of its street, a door beside it stays where it is', () => {
  const street = { line: [[0, 0], [10, 0], [40, 0]], width: 6 }, // prettier-ignore
    paths = [{ line: [[10.3, 20], [10.3, 3.4]] }, { line: [[30, 4.2], [31, 3.1]] }, { line: [[60, 9], [60, 30]] }], // prettier-ignore
    led = ledToStreets(paths, [street]),
    net = footNet(joinWays([...led, street]));
  assert.deepEqual(led[0].line.at(-1), [10, 0], "the street's own point, where it has one there");
  assert.deepEqual(led[1].line, [[30, 4.2], [31, 3.1], [31, 0]]); // prettier-ignore
  assert.deepEqual(led[2], paths[2]);
  const alone = net.links.filter(({ ends }) => ends.every(end => net.nodes[end].links.length === 1));
  assert.equal(alone.length, 1, 'only the one that is by no street');
});

test('a day of lessons is full between two of them', () => {
  assert.ok(shareAt(DAY.out, 9.42) > 0.95);
  assert.ok(shareAt(DAY.out, 8.95) < 0.45);
  assert.ok(shareAt(DAY.out, 3) < 0.1);
  assert.equal(shareAt(0.3, 7), 0.3);
  assert.ok(Math.abs(shareAt([[2, 0], [22, 1]], 0) - 0.5) < 1e-9); // prettier-ignore
});

test('as the hour empties a place those too many get up and go in, one after another', () => {
  const people = square({ day: { out: [[12, 1], [12.05, 0.2]], stay: 0.8 } }), // prettier-ignore
    { out: full, staying } = people.told();
  let most = 0,
    before = full;
  for (let i = 0; i < 3000; i++) {
    people.update(1 / 30, 12 + i / 30000);
    if (i % 30) continue;
    const { out } = people.told();
    most = Math.max(most, before - out);
    before = out;
  }
  assert.ok(staying > 20, `${staying} of ${full} stayed`);
  assert.ok(before < 0.45 * full, `${before} of ${full} are left`);
  assert.ok(most < 0.15 * full, `${most} were gone within a second`);
});

test('a room of a few sits still though the hour asks for a part of a party', () => {
  const desks = [-16, -12, -8, -4, 0, 4, 8, 12, 16].map(x => ({ ...ringOf({ x, z: 6, count: 1, rest: 'sit' }), minutes: [30, 90] })),
    alone = { ...PLACE_PEOPLE, settlers: 1, together: [1, 0, 0] };
  for (const out of [0.65, 0.7]) {
    const room = square({ stays: desks, queues: [], count: 8, day: { out, stay: 1 }, manners: alone }),
      { out: there, staying } = room.told();
    assert.ok(there > out * 8 && staying === there, `${staying} of ${there} sit`);
    for (let i = 0; i < 60 * 20; i++) {
      room.update(1 / 20, 12);
      assert.equal(room.told().staying, staying, `${out} out, after ${i / 20} s`);
    }
  }
});

test('as the hour calls them out a place is full in seconds, and as it ends who walks turns in by the nearest door', () => {
  const people = square({ day: { out: [[12, 0.1], [12.01, 1], [12.1, 1], [12.11, 0.05]], stay: 0.5 } }), // prettier-ignore
    out = () => people.told().out,
    run = (seconds, hour) => {
      for (let i = 0; i < 30 * seconds; i++) people.update(1 / 30, hour);
    };
  run(5, 12);
  const few = out();
  run(20, 12.05);
  const many = out();
  assert.ok(few < 20 && many > 80, `${few}, and 20 seconds later ${many}`);
  const before = people.figures.map(({ ax, az }) => [ax, az]);
  people.update(1 / 30, 12.15);
  assert.ok(
    people.figures.every(({ ax, az }, i) => Math.hypot(ax - before[i][0], az - before[i][1]) < 0.2 || people.figures[i].out === 0),
    'nobody jumps as they turn',
  );
  run(35, 12.15);
  assert.ok(out() < 0.25 * many, `${out()} of ${many} are left`);
});

test('people come, stay and go by the hour, and nobody jumps or walks through another', () => {
  const people = square(),
    was = people.figures.map(({ ax, az }) => [ax, az, 0]);
  let near = 0,
    seen = 0,
    alike = 0,
    pairs = 0;
  const did = new Set();
  for (let i = 0; i < 12000; i++) {
    people.update(1 / 30, 12 + i / 108000);
    people.figures.forEach((figure, n) => {
      const { ax, az, out, settled, role } = figure;
      did.add(role);
      if (figure.at) did.add(figure.at);
      if (out && was[n][2] === 1 && settled >= 1) {
        const far = Math.hypot(ax - was[n][0], az - was[n][1]);
        assert.ok(far < 0.7, `${role} goes ${far.toFixed(2)} m in one frame`);
      }
      was[n] = [ax, az, out];
    });
    if (i % 60) continue;
    const about = people.figures.filter(({ out, speed }) => out && speed > 0);
    seen += about.length;
    const busy = people.figures.filter(({ out, at }) => out && at && at !== 'chat' && at !== 'rest');
    for (const [i, a] of busy.entries())
      for (const b of busy.slice(i + 1))
        if (Math.hypot(a.ax - b.ax, a.az - b.az) < 0.9) {
          pairs++;
          alike += a.at === b.at;
        }
    for (const [i, a] of about.entries()) for (const b of about.slice(i + 1)) if (Math.hypot(a.ax - b.ax, a.az - b.az) < 0.25) near++;
  }
  assert.ok(near / seen < 0.01, `${near} times in ${seen} two were in one another`);
  assert.ok(alike <= pairs * 0.25, `${alike} of ${pairs} pairs side by side were at the same thing`);
  for (const what of ['walk', 'cross', 'ground', 'talk', 'wait', 'chat', 'read']) assert.ok(did.has(what), `nobody was at "${what}"`);
  assert.ok(people.told().staying > 5);
  people.update(1 / 30, 3);
  assert.ok(people.told().out < 20);
});

test('who comes to the open end of a way while somebody looks turns round there, and nobody gathers or leaps', () => {
  const people = createPlacePeople({
      ways: [{ line: [[-30, 0], [30, 0]], width: 5 }],
      doors: [{ x: -30, z: 0 }, { x: 30, z: 0 }],
      heightAt: () => 0,
      ...{ count: 40, hour: 12, seed: 3 },
    }), // prettier-ignore
    at = people.figures.map(({ ax, az }) => [ax, az]);
  const trail = []; // where each was in the last second
  let [most, all, turned, knots] = [0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const was = people.figures.map(({ out, home }) => out === 1 && home < 0);
    people.update(0.1, 12); // `out` stays 1 at an open end as long as it is in view
    people.figures.forEach(({ ax, az, home }, n) => {
      if (was[n]) assert.ok(Math.hypot(ax - at[n][0], az - at[n][1]) < 0.4, 'nobody leaps in view');
      if (was[n] && home > 0) turned++;
      at[n] = [ax, az];
    });
    trail.push(at.map(place => [...place]));
    if (trail.length > 11) trail.shift();
    if (i < 200) continue;
    const [before] = trail,
      stand = people.figures.filter(({ out }, n) => out === 1 && Math.hypot(at[n][0] - before[n][0], at[n][1] - before[n][1]) < 0.1).length;
    most = Math.max(most, stand);
    all += stand / 2800;
    const ends = people.figures.filter(({ out, home }) => out === 1 && home < 0);
    for (const [n, a] of ends.entries())
      for (const b of ends.slice(n + 1)) if (a.kin !== b.kin && Math.hypot(a.ax - b.ax, a.az - b.az) < 0.5) knots++;
  }
  assert.ok(turned > 40, `${turned} turned round`);
  assert.ok(most <= 16, `${most} stand at the two ends`);
  assert.ok(all < 2.5, `${all} stand there as a rule`);
  assert.ok(knots < 150, `${knots} times two strangers stood in one spot there`);
});

test('who stands at the open end of a way in full view does not go off by bus', () => {
  const people = createPlacePeople({
    ways: [{ line: [[-30, 0], [0, 0], [30, 0]], width: 3 }, { line: [[0, 0], [0, 60]], width: 3 }], // prettier-ignore
    doors: [{ x: -30, z: 0 }, { x: 30, z: 0 }, { x: 0, z: 60, yaw: Math.PI, isOpen: () => true, comers: 0 }], // prettier-ignore
    ...{ heightAt: () => 0, count: 16, hour: 12, seed: 4, manners: { ...PLACE_PEOPLE, rides: 1 } },
  });
  const were = people.figures.map(({ ax, az, out }) => [ax, az, out]);
  for (let i = 0; i < 30 * 200; i++) {
    people.update(1 / 30, 12);
    for (const [n, { ax, az, out }] of people.figures.entries()) {
      const [x, z, was] = were[n];
      if (out === 1 && was === 1)
        assert.ok(Math.hypot(ax - x, az - z) < 0.5, `number ${n} went ${Math.hypot(ax - x, az - z).toFixed(0)} m at once`);
      were[n] = [ax, az, out];
    }
  }
});

test('two groups on one walk go round each other, and round whoever keeps a post there', () => {
  const through = isShared => {
    const traffic = isShared ? [] : undefined,
      group = (doors, seed) =>
        createPlacePeople({
          ways: [{ line: [[-24, 0], [24, 0]], width: 4 }],
          ...{ doors, heightAt: () => 0, count: 14, hour: 12, seed, traffic },
        }), // prettier-ignore
      doors = [{ x: -24, z: 0, yaw: Math.PI / 2 }, { x: 24, z: 0, yaw: -Math.PI / 2 }], // prettier-ignore
      groups = [group(doors, 5), group(doors.toReversed(), 6)],
      post = createPosts({ posts: [{ look: 'gardener', spots: [[2, 0.4, 0]] }], heightAt: () => 0, hour: 12, traffic });
    let met = 0;
    for (let i = 0; i < 30 * 240; i++) {
      for (const mover of [...groups, post]) mover.update(1 / 30, 12);
      if (i % 6) continue;
      const [one, other] = groups.map(({ figures }) => figures.filter(({ out }) => out === 1));
      for (const a of [...one, ...other])
        for (const b of one.includes(a) ? [...other, ...post.figures] : post.figures)
          if (Math.abs(a.ax) < 20 && Math.hypot(a.ax - b.ax, a.az - b.az) < 0.35) met++;
    }
    return met;
  };
  const [apart, together] = [through(false), through(true)];
  assert.ok(apart > 40, `${apart} times one was in another before they knew of each other`);
  assert.ok(together < 0.08 * apart, `${together} times, against ${apart} apart`);
});

test('whoever is pushed back as far as they step does not move their legs', () => {
  // (a wall that throws them back)
  const isIn = x => x > 0 && x < 0.9,
    obstacles = { push: (x, z, _ground, _hip, hit) => isIn(x) && Object.assign(hit, { x: -0.02, z }) && true, clear: x => !isIn(x) },
    people = createPlacePeople({
      ways: [{ line: [[-20, 0], [20, 0]], width: 2 }],
      doors: [{ x: -20, z: 0 }, { x: 20, z: 0 }],
      heightAt: () => 0,
      ...{ count: 6, hour: 12, seed: 3, obstacles },
    }); // prettier-ignore
  let seen = 0;
  for (let second = 0; second < 120; second++) {
    const from = people.figures.map(({ ax, az }) => [ax, az]),
      legs = people.figures.map(() => true);
    for (let i = 0; i < 30; i++) {
      people.update(1 / 30, 12);
      people.figures.forEach(({ out, speed }, n) => (legs[n] &&= out === 1 && speed > 0.2));
    }
    people.figures.forEach(({ ax, az }, n) => {
      if (!legs[n]) return;
      seen++;
      assert.ok(Math.hypot(ax - from[n][0], az - from[n][1]) > 0.06, `one walks on the spot at ${ax.toFixed(1)}, ${az.toFixed(1)}`);
    });
  }
  assert.ok(seen > 20, `${seen} seconds of walking looked at`);
});

test('a clock turned from the busiest hour to a quiet one leaves some of them where they sit', () => {
  const people = square({ hour: 9.42 }); // between two lessons
  people.update(1 / 30, 9.42);
  const { out } = people.told();
  people.update(1 / 30, 20);
  const later = people.told();
  assert.ok(later.out > 0 && later.out < out && later.staying > 0, `${later.staying} of ${later.out} stay, ${out} were out before`);
});

test('two on a bench sit side by side, their hips on it and before its back', () => {
  const AHEAD = 0.17; // metres before the spot that the hips of one who sits are (rest-ways.js)
  for (const yaw of [0, 1.1, Math.PI]) {
    const { spots } = onBench({ x: 4, z: -2, yaw });
    assert.equal(spots.length, 2);
    for (const { x, z } of spots) {
      const deep = (x - 4) * Math.sin(yaw) + (z + 2) * Math.cos(yaw) + AHEAD,
        along = (x - 4) * Math.cos(yaw) - (z + 2) * Math.sin(yaw);
      assert.ok(deep > -0.08 && deep < 0.1 && Math.abs(Math.abs(along) - 0.42) < 1e-9);
    }
  }
});

test('where the hour allows a part of a party nobody gets up for it, and those too many go out for good', () => {
  const settled = { ...PLACE_PEOPLE, minutes: [60, 90], settlers: 1, together: [1, 0, 0] },
    beach = own => square({ queues: [], count: 8, manners: settled, ...own }),
    run = (people, seconds, hour) => {
      let walked = 0;
      for (let i = 0; i < seconds * 10; i++) {
        people.update(1 / 10, hour);
        walked += people.figures.filter(({ out, speed }) => out === 1 && speed > 0).length;
      }
      return walked;
    };
  // three and a half of eight are wanted: they stay where they are
  const few = beach({ day: { out: 0.44, stay: 1 }, seed: 2 }),
    { staying } = few.told();
  assert.ok(staying > 2, `${staying} stay`);
  assert.equal(run(few, 120, 12), 0);
  assert.equal(few.told().staying, staying);
  // from six down to two: each who gets up makes for a door, and no more of them than that
  const hours = [[12, 0.75], [12.01, 0.25], [24, 0.25]], // prettier-ignore
    many = beach({ day: { out: hours, stay: 1 }, seed: 2 });
  assert.ok(run(many, 400, 12.02) > 0);
  const { out, staying: left } = many.told();
  assert.ok(out === left && out >= 2 && out <= 3, `${left} of ${out} stay`);
});

test('the rain sends in who sat outside', () => {
  let rains = false;
  const people = square({ isRaining: () => rains });
  assert.ok(people.told().staying > 5);
  rains = true;
  for (let i = 0; i < 900; i++) people.update(1 / 30, 12);
  assert.equal(people.told().staying, 0);
});

test('rain at the instant of placing people keeps them off the grass and out of open lines', () => {
  let wet = false;
  const isRaining = () => wet,
    people = square({ isRaining }),
    later = square({ isRaining, isAtOnce: false });
  assert.ok(people.told().queueing > 0 && people.told().staying > 0);
  wet = true;
  later.putSome();
  people.update(0.01, 13);
  for (const crowd of [people, later]) {
    assert.equal(crowd.told().queueing, 0);
    assert.equal(crowd.told().staying, 0);
  }
  wet = false;
  people.update(0.01, 12);
  assert.ok(people.told().staying > 0 && people.told().queueing > 0);
  wet = true;
  for (let i = 0; i < 10; i++) people.update(0.1, 12);
  assert.equal(people.told().queueing, 0);
});

test('umbrellas go down under cover and come back up on the way home', () => {
  const group = (x, extra) => ringOf({ x, z: 4, count: 2, rest: 'talk', ...extra }),
    people = square({
      roundTrips: true,
      doors: [{ x: 0, z: 0, yaw: 0 }],
      stays: [group(-4, { roofed: true }), group(4, { inRain: true }), group(9, {})],
      isRaining: () => true,
      queues: [],
      day: { out: 1 },
      manners: { ...PLACE_PEOPLE, minutes: [0.05, 0.05] },
    });
  assert.equal(people.told().staying, 4);
  assert.deepEqual(
    people.figures.filter(f => f.out).map(f => f.sheltered),
    [true, true, false, false],
  );
  let left = false;
  for (let i = 0; i < 150; i++) {
    people.update(0.1);
    const first = people.figures[0];
    if (first.out && first.speed > 0 && first.ax > -3 && first.ax < -1) {
      assert.equal(first.sheltered, false);
      left = true;
    }
  }
  assert.ok(left);
});

test('the same seed gives the same people, and a place without two doors is refused', () => {
  const at = people => people.figures.map(({ ax, az }) => [ax, az]);
  assert.deepEqual(at(square()), at(square()));
  assert.throws(() => square({ doors: [] }), /two or more/);
});

test('those who sit on an edge that rises sit higher the farther along it they are', () => {
  const rows = rowAlong({ line: [[0, 0], [10, 0]], y: [0.2, 1.2], perch: [0.4, 0.6], seed: 4 }), // prettier-ignore
    spots = rows.flatMap(row => row.spots.map(spot => ({ ...row, ...spot })));
  assert.ok(spots.length > 5);
  for (const { x, y, perch } of spots) {
    assert.ok(Math.abs(y - (0.2 + x / 10)) < 0.02, `${x} ${y}`);
    assert.ok(Math.abs(perch - (0.4 + x / 50)) < 0.02);
  }
});

test('selected periods fill the room in order and leave it empty through the break', () => {
  const day = { first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9 };
  const hours = lessonHours({ ...day, periods: [5, 0, 1, 5] });
  assert.ok(hours.every(([at], i) => !i || at > hours[i - 1][0]));
  assert.deepEqual(
    [8, 9, 9.35, 10, 11, 13, 14, 17, 23].map(h => shareAt(hours, h)),
    [0, 1, 0, 1, 0, 0, 1, 0, 0],
  );
  assert.equal(shareAt(lessonHours({ ...day, periods: [], during: 0.4 }), 9), 0);
  assert.equal(shareAt(lessonHours({ ...day, periods: [0], during: 0.4 }), 9), 0.4);
});

test('on the round steps of a bowl one looks to its middle, a step higher in every row', () => {
  const stays = onRoundSteps({ x: 5, z: 7, y: 1, first: 4, deep: 0.8, high: 0.2, rows: [1, 3], from: 0, to: 1, between: 1 }),
    spots = stays.flatMap(stay => stay.spots);
  assert.ok(spots.length > 8);
  assert.deepEqual([...new Set(spots.map(({ y }) => y.toFixed(1)))], ['1.2', '1.6']);
  for (const { x, y, z, yaw } of spots) {
    const [dx, dz] = [5 - x, 7 - z],
      far = Math.hypot(dx, dz);
    assert.ok(z > 6.9 && Math.abs(far - (y > 1.4 ? 5.9 : 4.3)) < 0.02);
    assert.ok((Math.sin(yaw) * dx + Math.cos(yaw) * dz) / far > 0.99);
  }
});

test('one of some friends takes a picture of the others, who look at the telephone with the sight behind them', () => {
  const { spots, rest } = pictureOf({ x: 2, z: 3, yaw: 0.6, count: 4 }),
    [taker, ...others] = spots;
  assert.equal(rest, 'look');
  assert.deepEqual(taker, { x: 2, z: 3, yaw: 0.6, at: { picture: 1 } });
  assert.equal(others.length, 3);
  for (const { x, z, yaw } of others) {
    const [dx, dz] = [x - taker.x, z - taker.z],
      far = Math.hypot(dx, dz);
    assert.ok(far > 2 && far < 3 && (Math.sin(0.6) * dx + Math.cos(0.6) * dz) / far > 0.9, 'before who takes it');
    assert.ok((Math.sin(yaw) * -dx + Math.cos(yaw) * -dz) / far > 0.95, 'their faces to it');
  }
  assert.ok(others.every((one, i) => others.every((other, k) => k <= i || Math.hypot(one.x - other.x, one.z - other.z) > 0.5)));
});

test('a crowd whose people are named has families with a child, and never a child alone', () => {
  const { figures } = partiesOf({
    ...{ count: 120, from: { x: 0, z: 0 }, manners: PLACE_PEOPLE, random: mulberry32(4) },
    who: { walks: { parent: 1, uncle: 1 }, stays: { aunt: 1 }, children: { boy: 1, girl: 1 }, withChild: 0.6 },
  });
  const named = new Set(figures.map(({ look }) => look)),
    kinOf = Map.groupBy(figures, ({ kin }) => kin);
  assert.deepEqual([...named].sort(), ['aunt', 'boy', 'girl', 'parent', 'uncle']);
  for (const [first] of kinOf.values()) assert.ok(!['boy', 'girl'].includes(first.look));
});

test('friends can wear outfits together after the parties with dogs have their own looks', () => {
  const place = {
      ways: [{ line: [[0, 0], [0, 1.3]], width: 3 }],
      doors: [{ x: 0, z: 0, yaw: 0 }],
      stays: [1, 2, 3, 1].map((count, i) => ringOf({ x: i * 3 - 6, z: 6, count, rest: count > 1 ? 'talk' : 'wait' })),
      ...{ roundTrips: true, heightAt: () => 0, wears: [['coat', 'other coat'], 'cap'] },
    }, // prettier-ignore
    looks = people => people.figures.map(({ look }) => look),
    friends = createPlacePeople({ ...place, stays: place.stays.slice(1) }),
    together = createPlacePeople({ ...place, dogs: ['dog walker'], isAtOnce: false });
  assert.deepEqual(looks(friends), ['coat', 'other coat', 'cap', undefined, undefined, undefined]);
  together.putSome();
  assert.deepEqual(looks(together), ['dog walker', ...looks(friends)]);
});

test('terrace seats use the actual chairs and follow their doors, paths and benches onto the map', () => {
  const group = tableWithChairs([1, 2], { chairs: 3, turn: 0.35, bears: [{ thing: 'paperCup', y: 0.75 }] }),
    { ways, doors, stays, blocks } = terraceGuests({
      tables: [group],
      benches: [[9, 2, 0]],
      ways: [
        {
          width: 3,
          line: [
            [0, 0],
            [10, 0],
          ],
        },
      ],
      doors: [
        { at: [0, 1], yaw: 0 },
        { at: [10, 1], busy: 2 },
      ],
      y: 4,
      onMap: (x, z) => [10 + z, 20 - x],
      turn: Math.PI / 2,
      table: { back: 0, high: 0.8, stay: { hours: 0.5 } },
      bench: { offsets: [-1, 0, 1], back: 0, radius: 1.3 },
    });
  assert.deepEqual(ways, [
    {
      width: 3,
      line: [
        [10, 20],
        [10, 10],
      ],
    },
  ]);
  assert.deepEqual(doors, [
    { x: 11, z: 20, yaw: Math.PI / 2 },
    { x: 11, z: 10, busy: 2 },
  ]);
  assert.deepEqual(blocks, [
    { x: 12, z: 19, r: 0.9 },
    { x: 12, z: 11, r: 1.3 },
  ]);
  assert.deepEqual(
    stays.map(stay => stay.by),
    [[[10, 20]], [[10, 10]]],
  );
  assert.equal(stays[0].hours, 0.5);
  assert.deepEqual(
    stays[0].spots,
    group[1].places.map(([x, z, yaw]) => ({ x: 10 + z, z: 20 - x, yaw: yaw + Math.PI / 2, y: 4, table: 0.8, aside: 0.45 })),
  );
  assert.deepEqual(
    stays[1].spots.map(spot => spot.z),
    [12, 11, 10],
  );
  const box = { box: { wide: 2.1, deep: 0.8 }, places: [[3, 5, Math.PI / 2]] };
  assert.deepEqual(
    terraceGuests({ boxes: [box] }).blocks.map(({ x, z, r }) => [x, z, r].map(value => +value.toFixed(2))),
    [[3, 5.7, 0.85], [3, 5, 0.85], [3, 4.3, 0.85]], // prettier-ignore
  );
  assert.deepEqual(terraceGuests({ benches: [[2, 4, 0]] }).stays, [onBench({ x: 2, z: 4, yaw: 0 })]);
});

test('who is out with a dog goes alone and never sits down, and two who are told of have their bench to themselves', () => {
  const place = {
      ways: [{ line: [[0, 0], [30, 0], [30, 30], [0, 30], [0, 0]] }], // prettier-ignore
      doors: [{ x: 0, z: 0, yaw: 0 }, { x: 30, z: 30, yaw: 0 }], // prettier-ignore
      heightAt: () => 0,
    },
    walkers = createPlacePeople({ ...place, count: 12, stays: [onBench({ x: 15, z: -2, yaw: 0 })], dogs: ['dog walker'], day: { out: 1, stay: 0.9 } }), // prettier-ignore
    [owner] = walkers.owners,
    couple = createPlacePeople({
      ...{ ...place, doors: [place.doors[0]], roundTrips: true },
      stays: [onBench({ x: 15, z: 28, yaw: 0, y: 0, minutes: [0.2, 0.3], looks: ['uncle', 'aunt'] })],
    }),
    roles = new Set();
  assert.equal(walkers.owners.length, 1);
  assert.equal(walkers.figures[owner].look, 'dog walker');
  assert.deepEqual(couple.owners, []);
  assert.deepEqual(couple.figures.map(({ look }) => look), ['uncle', 'aunt']); // prettier-ignore
  for (let t = 0; t < 300; t += 1 / 15) {
    walkers.update(1 / 15);
    couple.update(1 / 15);
    roles.add(walkers.figures[owner].role);
  }
  assert.ok(!roles.has('sit'), [...roles].join());
});

test('set down a few at a time they come to the same places as at once', () => {
  const [once, later] = [square({ seed: 4 }), square({ seed: 4, isAtOnce: false })];
  assert.equal(later.told().staying, 0);
  let turns = 1;
  while (later.putSome(0)) turns++;
  assert.ok(turns > 20, `${turns} turns`);
  assert.deepEqual(later.told(), once.told());
  for (let i = 0; i < 60; i++) for (const people of [once, later]) people.update(1 / 30);
  assert.deepEqual(
    later.figures.map(({ ax, az, yaw, out }) => [ax, az, yaw, out]),
    once.figures.map(({ ax, az, yaw, out }) => [ax, az, yaw, out]),
  );
  // as the hour turns, `update` goes on with it
  later.update(1 / 30, 9);
  for (let i = 0; i < 200; i++) later.update(1 / 30, 9);
  assert.ok(later.told().out > 0);
});

test('whoever is set down in pieces of their way is seen only once they are where they belong', () => {
  const people = createPlacePeople({
      ways: [{ line: [[0, 0], [30, 0]] }], // prettier-ignore
      doors: [{ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 30, z: 0, yaw: -Math.PI / 2 }], // prettier-ignore
      stays: [6, 12, 18, 24].map(x => ({ spots: [{ x, z: 3, yaw: Math.PI }], by: [[x, 0]], rest: 'wait' })), // prettier-ignore
      heightAt: () => 0,
      count: 12,
      isAtOnce: false,
    }),
    placeOf = ({ ax, az }) => `${ax} ${az}`,
    seen = new Map();
  let pieces = 0;
  for (let goesOn = true; goesOn; pieces++) {
    goesOn = people.putSome(0);
    for (const figure of people.figures) {
      if (figure.out !== 1) continue;
      if (!seen.has(figure)) seen.set(figure, placeOf(figure));
      assert.equal(placeOf(figure), seen.get(figure));
    }
  }
  assert.ok(seen.size > 3 && pieces > seen.size, `${seen.size} in ${pieces} pieces`);
});

test('who is far from the eye goes as fast as who is near it, in every other frame', () => {
  const walked = eye => {
    const people = createPlacePeople({
        ways: [{ line: [[0, 0], [60, 0]], width: 3 }], // prettier-ignore
        doors: [{ x: 0, z: 0, yaw: Math.PI / 2 }, { x: 60, z: 0, yaw: -Math.PI / 2 }], // prettier-ignore
        ...{ heightAt: () => 0, count: 12, hour: 12, seed: 5 },
      }),
      inTheOpen = ({ out, ax }) => out === 1 && ax > 8 && ax < 52;
    let metres = 0,
      steps = 0,
      frames = 0;
    for (let i = 0; i < 1200; i++) {
      const was = people.figures.map(({ ax, az, out }) => ({ ax, az, out }));
      people.update(1 / 60, 12, eye);
      for (const [n, figure] of people.figures.entries()) {
        if (!inTheOpen(figure) || !inTheOpen(was[n])) continue;
        const gone = Math.hypot(figure.ax - was[n].ax, figure.az - was[n].az);
        frames++;
        metres += gone;
        if (gone > 0) steps++;
      }
    }
    return { pace: (metres / frames) * 60, moves: steps / frames };
  };
  const near = walked({ x: 30, z: 0 }),
    far = walked({ x: 30, z: 500 });
  assert.ok(Math.abs(far.pace / near.pace - 1) < 0.06, `${near.pace.toFixed(2)} and ${far.pace.toFixed(2)} m/s`);
  assert.ok(near.moves > 0.9 && far.moves < 0.55, `${near.moves.toFixed(2)} and ${far.moves.toFixed(2)} of the frames`);
});

test('a scheduled gathering seats the existing crowd and releases it even on a clock jump', () => {
  const spots = [
    { x: -1, z: 2, yaw: 0, at: 'listen', y: 0.6, perch: 0.08 },
    { x: 1, z: 3, yaw: Math.PI, at: 'conduct', rest: 'wait', look: 'teacher' },
  ];
  const options = {
    ways: [
      {
        line: [
          [-6, 0],
          [6, 0],
        ],
      },
    ],
    doors: [
      { x: -6, z: 0 },
      { x: 6, z: 0 },
    ],
    heightAt: () => 0.2,
    count: 2,
    gathering: { hours: [19, 22], spots },
  };
  const free = keptBefore({ eye: [-1, 1.7, 2], look: [-1, 1, 3] }, { near: 0.65, wide: 1, seconds: 1 });
  const opening = createPlacePeople({ ...options, hour: 20, free, isAtOnce: false });
  assert.equal(opening.putSome(), false);
  assert.equal(opening.told().out, 1);
  free.begin();
  free.pass(2);
  opening.update(0.1);
  assert.equal(opening.told().out, 2);
  assert.throws(() => createPlacePeople({ ...options, count: 1 }), /one gathering spot/);
  for (const hour of [12, 19.2]) {
    const crowd = createPlacePeople({ ...options, hour });
    const original = crowd.figures.slice();
    assert.equal(original[1].look, 'teacher');
    for (const h of [19, 19.01, 21.99, 22, 2, 20, 11]) {
      crowd.update(0.1, h);
      assert.equal(crowd.figures.length, 2);
      const seated = h >= 19 && h < 22;
      for (const [i, figure] of crowd.figures.entries()) {
        assert.equal(figure, original[i]);
        assert.equal(figure.at === spots[i].at, seated);
        if (seated) {
          assert.equal(figure.role, spots[i].rest ?? 'sit');
          assert.deepEqual([figure.ax, figure.ground, figure.az, figure.yaw], [spots[i].x, spots[i].y ?? 0.2, spots[i].z, spots[i].yaw]);
          assert.equal(figure.perch, spots[i].perch ?? 0);
          assert.equal(figure.doing, 1);
        } else if (figure.out) assert.ok(Math.abs(figure.az) < 1);
      }
      if (seated) assert.deepEqual(crowd.told(), { out: 2, staying: 2, queueing: 0 });
    }
  }
});
