import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowdDresser } from '../geometry/people/crowd-dresser.js';
import { ofPeople, wordsOfPeople } from '../geometry/people/people-look.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const list = createKindList();
defineKind(
  'people',
  'dyers',
  {
    title: 'Dyers',
    looks: [{ garb: 'tunic' }],
    look: { build: 1.1, skin: 0x3f6fae, hands: { skin: 0x101010, fingers: 5 } },
    face: { man: { from: 'heavy', nose: 1.3 }, woman: { nose: 0.7 } },
  },
  { list },
);
defineKind('people', 'hillDyers', { title: 'Hill dyers', face: { man: { from: 'dyers', jaw: 0.9 } } }, { list });

test('a look has what its people share, and what it says itself stands', () => {
  const plain = { garb: 'tunic' };
  assert.equal(ofPeople(plain, list), plain);
  const look = ofPeople({ people: 'dyers', w: 1.3, hands: { skin: 0x202020 } }, list);
  assert.equal(look.w, 1.3);
  assert.equal(look.skin, 0x3f6fae);
  assert.deepEqual(look.hands, { skin: 0x202020, fingers: 5 });
  assert.equal(wordsOfPeople('dyers', list).w, 1.1);
  assert.deepEqual(ofPeople(look, list), look); // whoever asks again gets the same
});

test("a people's heads are drawn from the engine's, a woman's from a woman's, and one people's from another's", () => {
  const { features } = ofPeople({ people: 'dyers' }, list);
  assert.equal(features.nose, 1.3);
  assert.ok(features.brow > 1); // the heavy head's
  assert.equal(ofPeople({ people: 'dyers', fem: 1 }, list).features.nose, 0.7);
  const hill = ofPeople({ people: 'hillDyers', fem: 1 }, list).features;
  assert.equal(hill.nose, 1.3);
  assert.equal(hill.jaw, 0.9);
});

test('a crowd of theirs is built from the same row', () => {
  const { looks, dress } = createCrowdDresser({ looks: [['walker', {}]], kinds: list }),
    place = dress({ kind: 'dyers' }).lookOf({}, 0, (index, salt, from) => from[0]);
  assert.equal(looks[place][1].people, 'dyers');
  assert.equal(looks[place][1].w, 1.1);
});
