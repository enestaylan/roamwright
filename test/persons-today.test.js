import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookWith } from '../geometry/people/crowd-either.js';
import { todaysBodies, todaysCrowd, todaysHead } from '../geometry/people/crowd-today.js';
import { HAIR_TODAY } from '../geometry/people/hair-today.js';
import { CUTS } from '../geometry/people/hair-cuts.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { personOf } from '../geometry/people/person-of.js';
import { TODAY_CUTS, personsOf, wornBy } from '../geometry/people/persons-today.js';
import { youngToday } from '../geometry/people/young-today.js';

const SEED = 481,
  named = name => TODAY_LOOKS.find(look => look.name === name);

test('every cut anyone wears today is there', () => {
  for (const ages of Object.values(TODAY_CUTS))
    for (const cuts of Object.values(ages)) for (const cut of cuts) assert.ok(HAIR_TODAY[cut] ?? CUTS[cut], `no cut is called ${cut}`);
});

test('four people wear a look, each with a face and a cut of hair of their own, on one neck', () => {
  for (const look of TODAY_LOOKS) {
    const persons = personsOf(look, SEED),
      faces = persons.map(one => personOf({ ...look, ...one, profile: true }, one.faceSeed).traits),
      told = `${look.name}: ${persons.map(({ hairStyle }) => hairStyle).join(', ')}`;
    assert.equal(persons.length, 4);
    assert.equal(new Set(persons.map(({ faceSeed }) => faceSeed)).size, 4);
    if (look.hairStyle !== 'bald' && !look.child) assert.equal(new Set(persons.map(({ hairStyle }) => hairStyle)).size, 4, told);
    assert.equal(persons[0].hairStyle, look.hairStyle);
    for (const face of faces) assert.equal(face.neckW, faces[0].neckW, `${look.name}: one collar for two necks`);
    assert.ok(new Set(faces.map(({ nose }) => nose.toFixed(3))).size > 1, `${look.name}: four of one nose`);
    if (look.fem || look.child) assert.ok(!persons.slice(1).some(({ beard }) => beard), told);
  }
});

test('the ages of a street go from children to the very old', () => {
  const ages = TODAY_LOOKS.filter(({ child }) => !child).flatMap(look =>
    personsOf(look, SEED).map(one => personOf({ ...look, ...one }, one.faceSeed).age),
  );
  assert.ok(Math.min(...ages) < 0.2 && Math.max(...ages) > 0.85, `from ${Math.min(...ages)} to ${Math.max(...ages)}`);
  assert.ok(new Set(ages.map(age => age.toFixed(2))).size > 20);
});

test('a look that has choices keeps them, and one person needs none', () => {
  const chosen = { ...named('tee'), either: [[{}, { hairStyle: 'crew' }]] };
  assert.equal(wornBy(chosen, SEED), chosen);
  assert.equal(wornBy(named('tee'), SEED, { count: 1 }).either, undefined);
});

test('a near head is bent as its wearer’s body is, and its eyes turn where they lie', () => {
  const buildBody = todaysBodies(),
    [, look] = todaysCrowd({ looks: [named('tee')] }).looks[0],
    middling = { face: [0, 0, 0, 0, 0, 0], girth: 0, breadth: 0, hair: 0 },
    head = own => todaysHead(buildBody, { ...lookWith(look, [1]), own, skin: 0xc99a7b, hair: 0x2d2420 }, SEED),
    broad = head({ ...middling, face: [1, 1, 0, 0, 0, 0] }),
    plain = head(middling);
  assert.equal(broad.flesh.position.length, plain.flesh.position.length);
  assert.ok(broad.sockets.eye[0] > plain.sockets.eye[0] * 1.04, 'the eyes stay where a narrower face has them');
  // the hands are the body's, and no face bends them
  const low = ({ flesh }) => Array.from({ length: flesh.position.length / 3 }, (_, i) => i).filter(i => flesh.position[i * 3 + 1] < 0.95);
  assert.ok(low(plain).length > 1000);
  for (const i of low(plain).slice(0, 500)) assert.equal(broad.flesh.position[i * 3], plain.flesh.position[i * 3]);
});

test('people of another time keep the hair and beard of their look, and differ in face and age', () => {
  const persons = personsOf({ name: 'judge', hairStyle: 'cropped', beard: 'full', age: 0.8, wears: [], does: ['walk'] }, 11, {
    cuts: null,
  });
  assert.equal(persons.length, 4);
  assert.deepEqual([...new Set(persons.map(one => `${one.hairStyle} ${one.beard} ${one.has.length}`))], ['cropped full 0']);
  assert.equal(new Set(persons.map(one => one.faceSeed)).size, 4);
});

test('somebody young is told by what is their own, over what the young share', () => {
  const she = youngToday({ seed: 3, fem: true, tall: 1.62, traits: { lips: 1.1 }, hairline: { peak: -5 } }),
    he = youngToday({ seed: 4, tall: 1.8, traits: { full: 0.6 }, person: { weather: 0.1 } });
  assert.equal(she.size, 0.9);
  assert.ok(she.grip && she.leftGrip && he.grip && he.leftGrip, 'near by, their fingers bend');
  assert.deepEqual(
    [she.person.traits.lips, she.person.traits.hollow, she.person.hair.hairline.peak, she.person.hair.hairline.temples],
    [1.1, 0, -5, -10],
  );
  assert.deepEqual(he.person, { eyeWhites: 0.8, weather: 0.1, traits: { full: 0.6 } });
  assert.ok(![she, he].some(words => 'tall' in words || 'traits' in words || 'hairline' in words));
});
