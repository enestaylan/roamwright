import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BROW_KINDS, EYE_KINDS, bloodOf, everydayFace } from '../geometry/people/face-kinds.js';
import { personOf } from '../geometry/people/person-of.js';
import { mulberry32 } from '../math/numbers/random.js';

const PEOPLE = 40,
  KINDS = { men: {}, women: { fem: true }, children: { child: true } };

test('a crowd has brows and eyes of every kind, and some of its people smile', () => {
  const faces = Array.from({ length: PEOPLE }, (_, seed) => everydayFace({ traits: {}, hair: {} }, 'women', mulberry32(seed)));
  assert.equal(
    new Set(faces.map(({ hair }) => hair.browForm.dense)).size,
    new Set(Object.values(BROW_KINDS).map(({ dense }) => dense)).size,
  );
  assert.ok(new Set(faces.map(({ traits }) => `${traits.tilt} ${traits.lidPeak}`)).size >= Object.keys(EYE_KINDS).length - 1);
  const smiling = faces.filter(({ traits }) => traits.smile).length;
  assert.ok(smiling > PEOPLE * 0.15 && smiling < PEOPLE * 0.6, `${smiling} smile`);
});

test('no mouth of a crowd hangs, and no eyes lie in the shade of their bone', () => {
  for (const [kind, look] of Object.entries(KINDS))
    for (let seed = 0; seed < PEOPLE; seed++) {
      const { traits } = personOf({ person: {}, profile: true, ...look }, seed);
      assert.ok(traits.corners > 0, `${kind} ${seed}: the corners of the mouth hang`);
      assert.ok(traits.socket <= 0.62 && traits.hood <= 0.7, `${kind} ${seed}: deep eyes`);
    }
});

test('blood shows more in a pale face than its shade alone would have it, and no more in a dark one', () => {
  const least = skin => bloodOf(skin, () => 0);
  assert.ok(least(0xe8c4ae) > 1);
  assert.ok(least(0x584036) <= 0.25 + 1e-9);
  assert.ok(bloodOf(0xe8c4ae, () => 0.99) > least(0xe8c4ae));
});

test('a head that asks for no profile keeps the blood its shade gives it', () => {
  assert.equal(personOf({ person: {} }, 5).warmth, undefined);
});
