import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { HOUSE_SEEN, createHousePeople, houseJobs, housePosts } from '../motion/towns/house-people.js';
import { strewn } from '../motion/towns/place-spots.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { houseMovers } from '../motion/towns/house-movers.js';
import { createPlaceLife } from '../rendering/world/place-life.js';

const plan = {
    ...{ name: 'Canteen', at: [50, -20], turn: 0.6, y: 2 },
    outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
    storeys: [
      {
        height: 3.4,
        rooms: {
          ...{ cut: 'z', at: [9] },
          parts: [
            { name: 'hall', use: 'classroom', doors: [{ to: 'passage', along: 0.2 }] },
            { name: 'passage', doors: [{ at: [0, 10.5], wide: 1.4 }, { at: [18, 10.5], wide: 1.4 }] }, // prettier-ignore
          ],
        },
      },
    ],
  },
  house = {
    ...{ name: 'canteen', plan, most: 20, middle: [9, 6], reach: 12 },
    rows: [{ room: 'hall', does: 'lecture', share: 0.6 }, { does: 'pass', many: 4 }], // prettier-ignore
    staff: [{ look: 'cook', yaw: 1, spots: [[4, 11]] }], // prettier-ignore
    games: [{ court: { x: 9, z: 5 }, many: 5, seed: 2 }],
  },
  stood = ([x, z]) => ({ x: 50 + x * Math.cos(0.6) + z * Math.sin(0.6), z: -20 - x * Math.sin(0.6) + z * Math.cos(0.6) }),
  near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a house has its people where it stands, read by a worker or by the page alike', async () => {
  const asked = [],
    pool = { pooled: () => true, run: async (job, name) => (asked.push(job), houseJobs([house])[job](name)) };
  const [[byPage], [byWorker]] = [createHousePeople([house]), createHousePeople([house], { workers: Promise.resolve(pool) })];
  await Promise.all([byPage.ready, byWorker.ready]);
  assert.deepEqual(asked, ['people indoors']);
  const { x, z } = stood([9, 6]);
  for (const people of [byPage, byWorker]) {
    near(people.middle.x, x);
    near(people.middle.z, z);
    people.update(0.1, 12);
    assert.equal(people.seen, HOUSE_SEEN);
    assert.ok(people.figures.filter(({ out }) => out === 1).length > 4);
  }
  assert.deepEqual(byPage.told(), byWorker.told());
  assert.ok(houseMovers({ plan, rows: house.rows, hour: 12 })[0].figures.length > 4);
  assert.throws(() => houseJobs([house])['people indoors']('mill'), /no house is called 'mill'; there are canteen/);
});

test('who works behind a counter stands at it, on the floor of the storey, turned with the house', () => {
  const [post] = housePosts([house, { ...house, staff: undefined }]),
    { x, z } = stood([4, 11]);
  assert.equal(post.look, 'cook');
  near(post.y, 2);
  near(post.spots[0][0], x);
  near(post.spots[0][1], z);
  near(post.spots[0][2], 1.6);
});

test('the life of a place: those out of doors, in the houses, at work, the beasts, and a bus that brakes for them', async () => {
  const street = { ways: [{ line: [[0, 0], [20, 0]] }], doors: [{ x: 0, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }], heightAt: () => 3, count: 8 }, // prettier-ignore
    steps = [],
    drawn = [],
    beasts = [{ kind: 'cat' }];
  let brakesFor;
  const life = createPlaceLife({
    ...{ hour: 12, crowds: { looks: TODAY_LOOKS, clothes: [0x26344d] }, houses: [house], beasts },
    outdoors: (groundAt, line) => (assert.equal(line.name, 'ring'), [street]),
    posts: [{ posts: [{ look: 'gardener', spots: [[3, 4, 0]] }] }], // prettier-ignore
    startLine: (groundAt, onFoot) => ((brakesFor = onFoot), { name: 'ring', update: dt => steps.push(dt) }),
    showLine: (world, uniforms, line) => ({ ready: Promise.resolve(line), update: (camera, dt, { night }) => drawn.push(night) }),
  });
  assert.deepEqual(life.people.clothes, [0x26344d]);
  assert.equal(life.people.beasts(), beasts);
  const movers = life.people.movers({ groundAt: () => 3 });
  assert.equal(movers.length, 5); // the street, the house, the game in it, the gardener, the cook
  const [game] = movers.filter(({ ball }) => ball),
    { x: courtX, z: courtZ } = stood([9, 5]);
  assert.ok(game.inRooms && Math.hypot(game.middle.x - courtX, game.middle.z - courtZ) < 1e-6);
  const [gardener, cook] = movers.slice(-2);
  assert.deepEqual([gardener.inRooms, cook.inRooms], [false, true], 'the lamps of a house light who works in it, and nobody out of doors');
  assert.equal([...brakesFor()].length, 8);
  await life.show({ workers: null }, {}).ready;
  await movers[1].ready;
  life.update(null, 3, true);
  assert.deepEqual([steps, drawn], [[0.25], [true]]);
});

test('the rain sends in who sits out of doors, and nobody in a house wants an umbrella', () => {
  let rains = false;
  const life = createPlaceLife({
      crowds: { looks: TODAY_LOOKS },
      outdoors: () => [
        {
          ...{ ways: [{ line: [[0, 0], [40, 0]], width: 3 }], doors: [{ x: 0, z: 0, yaw: 1.6 }, { x: 40, z: 0, yaw: -1.6 }], heightAt: () => 0 }, // prettier-ignore
          ...{
            count: 40,
            stays: strewn({
              area: [
                [4, 3],
                [36, 3],
                [36, 20],
                [4, 20],
              ],
              count: 16,
              seed: 2,
            }),
            day: { out: 1, stay: 0.6 },
          },
        },
      ],
    }),
    [square] = life.people.movers({ groundAt: () => 0, isRaining: () => rains });
  assert.ok(square.told().staying > 2);
  rains = true;
  for (let i = 0; i < 900; i++) square.update(1 / 30, 12);
  assert.equal(square.told().staying, 0);
  assert.ok(square.told().out > 4, `${square.told().out} go on their way`);
  assert.equal(new CrowdFigure({ inRoom: true }).sheltered, true);
  assert.equal(new CrowdFigure({}).sheltered, false);
});

test('a place may have people alone', async () => {
  const life = createPlaceLife({ crowds: { looks: TODAY_LOOKS } });
  assert.deepEqual(life.people.movers({ groundAt: () => 0 }), []);
  await life.show({}, {}).ready;
  life.update(null, 0.1);
});

test('live voices wait for the room and court strikes sound only where the ball is', async () => {
  const life = createPlaceLife({ crowds: { looks: TODAY_LOOKS }, houses: [house] }),
    [people, game] = life.people.movers({ groundAt: () => 0 }),
    sounds = life.sounds(),
    ears = { ...stood([9, 5]), y: 3.5 },
    hits = [],
    sound = { listenerAt: () => ears, placed: (x, y, z, play) => play(), thud: () => hits.push(game.ball.bounces) };
  let here = { ...plan };
  life.show({ premises: { home: () => here } }, {});
  assert.equal(sounds.mix(sound).crowd, 0);
  await people.ready;
  assert.ok(sounds.mix(sound).crowd > 0);
  function play() {
    for (let i = 0; i < 60; i++) {
      game.update(1 / 60, 12);
      if (i % 15 === 14) sounds.mix(sound);
    }
  }
  play();
  assert.deepEqual(hits, [1]);
  here = null;
  play();
  assert.ok(game.ball.bounces > 1);
  here = plan;
  sounds.mix(sound);
  assert.deepEqual(hits, [1]);
});

test('a house hides its staff and games with the visitors, leaving other staff in sight', () => {
  const gated = { ...plan, peopleAtDoors: 3 },
    looks = ['parent', 'girl'],
    rows = [{ does: 'pass', many: 2, together: [0, 1, 0], looks }],
    local = houseMovers({ plan: gated, rows, staff: house.staff, hour: 12 }),
    life = createPlaceLife({
      crowds: { looks: TODAY_LOOKS },
      houses: [
        { ...house, plan: gated, rows, looks, most: 2 },
        { ...house, name: 'other', games: [] },
      ],
    }),
    [inside, other, game, crew, shared] = life.people.movers({ groundAt: () => 0 });
  assert.deepEqual(new Set(local[0].figures.map(f => f.look)), new Set(looks));
  assert.equal(new Set(local[0].figures.map(f => f.kin)).size, 1);
  for (const mover of [...local, inside, game, crew]) {
    assert.ok(mover.visibleFrom({}, gated, () => true));
    assert.ok(!mover.visibleFrom({}, gated, () => false));
    assert.ok(!mover.visibleFrom({ x: 500, y: 3, z: 10 }, null));
  }
  assert.equal(other.visibleFrom, undefined);
  assert.equal(shared.visibleFrom, undefined);
  assert.equal(crew.figures.length, 1);
  assert.equal(shared.figures.length, 1);
});
