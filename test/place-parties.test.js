import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApart } from '../geometry/people/crowd-own.js';
import { mulberry32 } from '../math/numbers/random.js';
import { REST_WAYS, wayOf } from '../motion/people/rest-ways.js';
import { PLACE_PEOPLE, createPlacePeople } from '../motion/towns/place-people.js';
import { createPartyPlacement, partiesOf, partyCounts } from '../motion/towns/place-parties.js';

const { figures, parties } = partiesOf({ count: 240, from: { x: 0, z: 0 }, manners: PLACE_PEOPLE, random: mulberry32(5) }),
  wayFor = ({ ph }, rest) => wayOf(rest, (Math.abs(ph) * 0.618034) % 1);

test('no two friends sit in the same way or have books of one colour', () => {
  let alike = 0;
  for (const { members } of parties) {
    const friends = members.map(({ n }) => figures[n]);
    for (const rest of ['sit', 'ground', 'cross', 'lie']) {
      const ways = friends.map(figure => wayFor(figure, rest));
      if (friends.length <= REST_WAYS[rest].filter(way => way.skirt !== 'only').length - 1)
        assert.equal(new Set(ways).size, ways.length, `${rest}: ${ways}`);
    }
    const covers = friends.map(({ ph }) => Math.floor(ph * 7.13) % 4);
    if (new Set(covers).size < covers.length) alike++;
  }
  assert.ok(alike < parties.length * 0.12, `${alike} of ${parties.length}`);
});

test('friends are kin, and some choose a cup or a telephone to take with them', () => {
  for (const { members } of parties) assert.equal(new Set(members.map(({ n }) => figures[n].kin)).size, 1);
  const chosen = parties.flatMap(({ members }) => members.map(({ takes }) => takes)),
    share = what => chosen.filter(one => one === what).length / chosen.length;
  assert.ok(share('drink') > 0.06 && share('phone') > 0.05 && share('') > 0.6);
});

test('a walker leaves the door with a drink or phone in hand and waits to pick up a basket', () => {
  for (const item of ['drink', 'phone', 'basket']) {
    const { figures: [walker] } = createPlacePeople({
      ways: [{ line: [[0, 0], [20, 0]], width: 4 }],
      doors: [{ x: 0, z: 0 }, { x: 20, z: 0 }],
      heightAt: () => 0,
      count: 1,
      manners: { ...PLACE_PEOPLE, phones: 0, carries: { [item]: 1 } },
    }); // prettier-ignore
    assert.equal(walker.at, item === 'basket' ? '' : item, item);
  }
});

test('kin draw apart as long as there is something else to draw', () => {
  const draw = createApart(),
    three = [0, 1, 2].map(i => draw(1, again => (i + again) % 3));
  assert.equal(new Set(three).size, 3);
  assert.equal(
    draw(1, () => 0),
    0,
  ); // nothing is left
  assert.equal(
    draw(0, () => 2),
    2,
  );
});

test('reset during placement discards an unfinished route and releases its seats and queue', () => {
  const about = {},
    seat = {},
    queue = { waits: [] },
    done = [];
  let target = 2;
  const placement = createPartyPlacement({
    parties: ['a', 'b'],
    stayPlaces: [seat],
    queuePlaces: [queue],
    about,
    allowed: () => target,
    isRaining: () => false,
    *puttingDown(party, index, wanted) {
      assert.equal(about.isPlacing, true);
      seat.taken++;
      queue.waits.push(party);
      yield;
      done.push([index, wanted]);
    },
    onPlaced: () => done.push('complete'),
  });
  placement.reset();
  assert.equal(placement.putSome(0), true);
  assert.equal(placement.count, 0);
  assert.deepEqual(queue.waits, ['a']);
  target = 1;
  placement.reset();
  assert.equal(seat.taken, 0);
  assert.deepEqual(queue.waits, []);
  assert.equal(placement.putSome(), false);
  assert.equal(placement.count, 2);
  assert.equal(about.isPlacing, false);
  assert.deepEqual(done, [[0, 1], [1, 1], 'complete']);
});

test('named looks start after dog walkers and attendance counts every friend', () => {
  const { figures, parties } = partiesOf({
    count: 5,
    from: { x: 0, z: 0 },
    random: mulberry32(5),
    manners: { ...PLACE_PEOPLE, together: [0, 1, 0] },
    dogs: ['walker'],
    wears: [['singer', 'player'], 'reader'],
  });
  assert.deepEqual(
    figures.slice(0, 4).map(person => person.look),
    ['walker', 'singer', 'player', 'reader'],
  );
  parties[0].isIn = parties[1].isIn = false;
  parties[1].state = 3;
  assert.deepEqual(partyCounts(parties, [{ waits: parties[0].members }], 3), { out: 3, staying: 2, queueing: 1 });
});
