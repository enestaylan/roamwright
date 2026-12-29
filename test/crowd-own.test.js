import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CROWD_TINT_FLOATS,
  EITHER_GROUPS,
  IN_ROOM,
  MIDDLE,
  NEIGHBOURS,
  OWN_AT,
  choicesOf,
  createChooser,
  createDeal,
  crowdShift,
  ownShape,
  packColour,
  readOwn,
  writeOwn,
} from '../geometry/people/crowd-own.js';
import { createHash } from '../math/numbers/random.js';

const hash2 = createHash();
const bits = (n, at, size) => (n >> at) & ((1 << size) - 1);

test("a person's own texel holds each of its numbers whole, in a 32-bit float", () => {
  const out = new Float32Array(CROWD_TINT_FLOATS);
  const inside = new Float32Array(out.length);
  writeOwn(inside, OWN_AT, { face: [0, 0, 0, 0, 0, 0], girth: 0, breadth: 1, hair: 0, wear: 1, inRoom: true }, [3, 2, 1], 0);
  assert.ok(inside[OWN_AT + 3] & IN_ROOM);
  assert.deepEqual([readOwn(inside, OWN_AT).breadth, readOwn(inside, OWN_AT).choices], [1, [3, 2, 1]]);
  writeOwn(out, OWN_AT, { face: [-1, 1, 0, 1, 0, 1], girth: 1, breadth: 1, hair: -1, wear: 1 }, [3, 2, 1], packColour(1, 0.25, 0));
  const [x, y, z, w] = out.subarray(OWN_AT);
  assert.deepEqual(
    [0, 6, 12, 18].map(at => bits(x, at, 6)),
    [0, 2 * MIDDLE, MIDDLE, 2 * MIDDLE],
  );
  assert.deepEqual(
    [0, 6, 12, 18].map(at => bits(y, at, 6)),
    [MIDDLE, 2 * MIDDLE, 2 * MIDDLE, 0],
  );
  assert.deepEqual(
    [0, 8, 16].map(at => bits(z, at, 8)),
    [255, 128, 0],
  );
  assert.deepEqual([bits(w, 0, 2), bits(w, 2, 2), bits(w, 4, 2), bits(w, 6, 4), bits(w, 10, 6)], [3, 2, 1, 15, 2 * MIDDLE]);
});

test("a look's girths and choices bound its people, and a crowd elsewhere is of other people", () => {
  const either = [
      [{}, {}, {}],
      [{}, {}],
    ],
    seen = new Set();
  for (let who = 0; who < 200; who++) {
    const { girth, wear } = ownShape(hash2, who, { girth: [0.2, 0.9], wear: [0.4, 0.5] }),
      choices = choicesOf(hash2, who, either);
    assert.ok(girth >= 0.2 && girth <= 0.9 && wear >= 0.4 && wear <= 0.5);
    assert.equal(choices.length, EITHER_GROUPS);
    assert.ok(choices[0] < 3 && choices[1] < 2 && choices[2] === 0);
    seen.add(choices.join());
  }
  assert.equal(seen.size, 6, 'every choice of each group is worn by someone');
  assert.notEqual(crowdShift(hash2, { cx: 10, cz: 4 }), crowdShift(hash2, { cx: 24, cz: 4 }));
  assert.deepEqual(ownShape(hash2, 7, {}, true).face, [0, 0, 0, 0, 0, 0], 'heads of their own keep the faces they were made with');
});

test('nobody in a dense crowd is dressed and shorn as somebody beside them', () => {
  const either = [
      [{}, {}, {}],
      [{}, {}, {}],
    ],
    choose = createChooser(hash2),
    [wide, gap] = [24, 1.15],
    people = Array.from({ length: wide * wide }, (_, who) => {
      const [x, z] = [(who % wide) * gap, Math.floor(who / wide) * gap];
      return { x, z, worn: choose(who, 0, either, x, z).join(), byChance: choicesOf(hash2, who, either).join() };
    });
  let [pairs, alike, byChance] = [0, 0, 0];
  for (const [i, a] of people.entries())
    for (const b of people.slice(i + 1)) {
      if (Math.hypot(a.x - b.x, a.z - b.z) >= NEIGHBOURS) continue;
      pairs++;
      alike += a.worn === b.worn;
      byChance += a.byChance === b.byChance;
    }
  assert.ok(byChance > pairs / 15, 'chance alone puts many beside their like');
  assert.ok(alike < pairs / 200, `${alike} of ${pairs} neighbours are dressed alike`);
});

test('what is dealt goes round before anybody has it twice, in another order each time', () => {
  const deal = createDeal(hash2, 38),
    list = Array.from({ length: 24 }, (_, n) => `shirt ${n}`),
    rounds = [0, 1, 2].map(round => list.map((_, i) => deal(round * 24 + i, list)));
  for (const round of rounds) assert.equal(new Set(round).size, 24);
  assert.notDeepEqual(rounds[0], rounds[1]);
  assert.deepEqual(rounds[1], list.map((_, i) => createDeal(hash2, 38)(24 + i, list))); // prettier-ignore
});
