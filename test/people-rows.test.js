/** People told one by one: each looks as their row says and as nobody else, walks where it says, and a slip in a row is told. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { createCrowdDresser } from '../geometry/people/crowd-dresser.js';
import { mulberry32 } from '../math/numbers/random.js';
import { peopleOf } from '../motion/crowds/crowd-kinds.js';
import { passersAlong, planPeople } from '../motion/towns/people-rows.js';
import { layWorldPeople, standWorldPeople } from '../rendering/world/world-people.js';
import { createKindList, defineKind, kindsOf } from '../runtime/kinds/kinds.js';
import { crowdsOf } from './world-around.js';

const CLOTHES = [0x111111],
  plan = (rows, more) => planPeople({ rows, random: mulberry32(3), clothes: CLOTHES, ...more });
// what each of them is dressed in, as the crowds dress them: their look, its place in the table, and their people's colors
function dressed(rows, more) {
  const { people, kinds } = plan(rows, more),
    { looks, dress } = createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS, kinds });
  return people.map(({ list: [one], kind, uniform }) => {
    const { lookOf, palette } = dress({ kind, uniform }),
      at = lookOf(one, 0, (index, salt, list) => list[0]);
    return { at, name: looks[at][0], look: looks[at][1], palette };
  });
}

test('a person of a row has skin, hair, clothes and build of their own', () => {
  const rows = [{ x: 4, z: -7, skin: 0x8a5a3c, hair: 0x2a5fd0, clothes: 0x446688, build: 1.2 }, { x: 0, z: 0 }], // prettier-ignore
    [own, plain] = dressed(rows);
  assert.deepEqual(own.palette, { skins: [0x8a5a3c], hair: [0x2a5fd0] });
  assert.deepEqual([own.look.w, own.look.greyed], [1.2, 0]);
  assert.deepEqual([plain.name, plain.palette], ['walker', {}]);
  assert.deepEqual(plan(rows).people.map(({ clothes }) => clothes), [[0x446688], CLOTHES]); // prettier-ignore
});

test('people built and dyed alike share one body to be made', () => {
  const bodies = rows => new Set(dressed(rows.map(row => ({ x: 0, z: 0, ...row }))).map(({ at }) => at)).size;
  assert.equal(bodies([1, 2, 3].map(hair => ({ hair, build: 1.1 }))), 1, 'a color costs no body');
  assert.equal(bodies([1, 1.1, 1.2].map(build => ({ build }))), 3);
});

test('whose hair has a color goes bareheaded', () => {
  for (const look of ['apron', 'hood', 'soldier'])
    for (const { hood, helm } of [dressed([{ x: 0, z: 0, look, hair: 1 }])[0].look].flatMap(({ either = [], ...rest }) => [
      rest,
      ...either.flat(),
    ]))
      assert.ok(!hood && !helm, look);
});

test('one of a people of the world’s own is as that people are, but for what the row says', () => {
  const kinds = createKindList(),
    rows = [{}, { hair: 7 }, { skin: 5, look: 'cap' }, { kind: 'city' }].map(row => ({ x: 0, z: 0, kind: 'dyers', ...row })); // prettier-ignore
  defineKind('people', 'dyers', { title: 'Dyers', looks: ['basket'], look: { hands: { skin: 1 }, skin: 2, hair: 3 }, pace: 0.8 }, { list: kinds }); // prettier-ignore
  const [plain, dyed, capped, other] = dressed(rows, { kinds });
  for (const { look } of [plain, dyed, capped]) assert.deepEqual(look.hands, { skin: 1 });
  assert.equal(other.look.hands, undefined);
  assert.deepEqual([plain.palette, dyed.palette, capped.palette], [{ skins: [2], hair: [3] }, { skins: [2], hair: [7] }, { skins: [5], hair: [3] }]); // prettier-ignore
  assert.match(capped.name, /^cap/);
  const planned = plan(rows, { kinds });
  assert.equal(peopleOf(planned.people[1].kind, planned.kinds).pace, 0.8);
  assert.deepEqual(Object.keys(kindsOf('people', { list: kinds })), ['dyers'], 'the world’s own list stays as it was');
  assert.throws(() => plan(rows), /people\[0\] has the kind "dyers", which is not one of: city/);
});

test('one stands where the row says, another walks to its points and back', () => {
  const [stands, walks] = plan([{ x: 4, z: -7, rot: 1, size: 0.9 }, { x: 0, z: 0, walk: [[10, 0], [10, 5]] }]).people.map(({ list }) => list[0]); // prettier-ignore
  assert.equal(stands.role, 'wait');
  assert.equal(plan([{ x: 1, z: 1, does: 'sell' }]).people[0].list[0].role, 'sell');
  assert.throws(() => plan([{ x: 1, z: 1, does: 'swim' }]), /does/);
  assert.deepEqual([stands.ax, stands.az, stands.yaw, stands.s], [4, -7, 1, 0.9]);
  assert.deepEqual(
    walks.legs.map(({ x0, z0 }) => [x0, z0]),
    [[0, 0], [10, 0], [10, 5], [10, 0]], // prettier-ignore
  );
});

test('a slip in a row is told in one line', () => {
  assert.throws(
    () => plan([{ name: 'Smith', x: 0, z: 0, hairs: 1 }]),
    /people\[0\] \("Smith"\): there is no field "hairs" \(did you mean "hair"\?\), only: x, z/,
  );
  assert.throws(() => plan([{ x: 0, z: 0, look: 'wizard' }]), /has the look "wizard", which is not one of: walker/);
});

test('late at night most who walk have gone in, and by day nobody has', async () => {
  let awayOf = null,
    isTurned = null;
  const people = standWorldPeople({
    ...{ parent: new THREE.Group(), camera: new THREE.PerspectiveCamera(), renderer: null, spaces: null, groundAt: () => 0 },
    roads: [{ line: [[-50, 0], [50, 0]] }], // prettier-ignore
    createCrowds: () => ({
      ...crowdsOf()(),
      createUpdater: ({ getAwayShare, isClockTurned }) => ([awayOf, isTurned] = [getAwayShare, isClockTurned]) && { updateCrowds() {} },
    }),
  });
  await people.ready;
  const shares = [12, 18, 21, 23.5, 2, 7].map(hour => (people.update(1 / 60, null, hour), awayOf()));
  assert.deepEqual([shares[0], shares[1], shares[5]], [0, 0, 0]);
  assert.ok(shares[2] > 0.3 && shares[2] < 0.6 && shares[3] > 0.8 && shares[4] > 0.8);
  assert.equal(isTurned(), true, 'five hours in a frame');
  people.update(1 / 60, null, 7.0002);
  assert.equal(isTurned(), false, 'the day passes');
});

test('the bodies of those in the first view are asked for before any other, and the others once the page is open', async () => {
  let isOpening = true;
  const crowds = crowdsOf()(),
    all = [],
    wanted = [];
  Object.assign(crowds, {
    addCrowd: list => (all.push(...list), { list }),
    build: () => all.forEach((one, i) => ((one.look = i), (crowds.batches.batches.variants[i] = { i, size: 1 }))),
  });
  Object.assign(crowds.batches, { wantLook: ({ i }) => wanted.push(i), looksWanted: () => wanted.length > 0 });
  const people = standWorldPeople({
    ...{ parent: new THREE.Group(), camera: new THREE.PerspectiveCamera(), renderer: null, spaces: null, groundAt: () => -1.7 },
    workers: { pooled: () => true },
    list: [40, 3, -50, -20, -400].map(z => ({ x: 0, z })), // one looks to -z
    createCrowds: () => crowds,
    isOpening: () => isOpening,
  });
  await people.ready;
  assert.deepEqual(wanted.splice(0), [1, 3, 2], 'the nearest of them first, and who stands close behind one');
  people.update(1 / 60, null);
  assert.deepEqual(wanted, [], 'the workers have enough to do for the first picture');
  isOpening = false;
  people.update(1 / 60, null);
  assert.deepEqual(wanted, [0, 4], 'then who stands farther behind one, or too far off to be told');
});

test('on a page that opens those who go by their own hours are set out a step at a time', async () => {
  const heard = [];
  let rains = null;
  const people = await layWorldPeople({
    ...{ parent: new THREE.Group(), camera: new THREE.PerspectiveCamera(), renderer: null, spaces: null, groundAt: () => 0 },
    createCrowds: crowdsOf(),
    breathe: async () => heard.push('breath'),
    *moversInSteps({ isRaining }) {
      rains = isRaining;
      heard.push('one');
      yield;
      heard.push('other');
      return [{ figures: [], middle: { x: 0, z: 0 }, reach: 1, update() {} }];
    },
  });
  assert.deepEqual([heard, people.movers.length], [['one', 'breath', 'other'], 1]);
  await people.ready;
  people.update(1 / 60, null, 12, null, 0.5);
  assert.equal(rains(), true, 'and they hear of the rain');
});

test('those of a list stand among as many more as are asked for', () => {
  const told = [],
    stand = options =>
      standWorldPeople({
        ...{ parent: new THREE.Group(), camera: null, renderer: null, spaces: null, groundAt: () => 0 },
        roads: [{ line: [[-50, 0], [50, 0]] }], // prettier-ignore
        createCrowds: crowdsOf(people => told.push(people.length)),
        ...options,
      }).people.length;
  assert.equal(stand({ list: [{ x: 0, z: 0 }], count: 12 }), 13);
  assert.deepEqual(told, [1, 12], 'a crowd for the one, and one for the others');
  assert.equal(stand({ list: [{ x: 0, z: 0 }] }), 1);
  assert.equal(stand({}), 20);
});

test('those who pass go up and down stretches of a way, most of them where it is told to be busy', () => {
  const way = Array.from({ length: 20 }, (_, i) => [i * 10, 0]),
    rows = passersAlong([way, way.map(([x]) => [x, 2])], { count: 40, looks: ['porter', 'merchant'], most: [8, 12] }),
    begins = rows.map(({ x, walk }) => Math.min(x, walk.at(-1)[0]) / 10);
  assert.equal(rows.length, 40);
  assert.ok(rows.every(({ z, walk }, i) => z === (i % 2) * 2 && walk.length === 4));
  assert.ok(rows.some(({ x, walk }) => walk[0][0] > x) && rows.some(({ x, walk }) => walk[0][0] < x), 'some go up and some down');
  assert.ok(begins.filter(from => from >= 8 && from < 12).length >= 30);
  assert.ok(begins.every(from => from >= 0 && from <= 15));
  assert.equal(passersAlong([way.slice(0, 3)], { count: 2, looks: ['porter'], most: [8, 12] })[0].x, 0, 'a short way is gone whole');
});
