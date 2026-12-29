import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MEASURES, takenOf } from '../geometry/people/face-measures.js';
import { PROFILE, toProfile } from '../geometry/people/face-profile.js';
import { personOf } from '../geometry/people/person-of.js';

const KINDS = { men: {}, women: { fem: true }, children: { child: true } },
  PEOPLE = 24,
  profileOf = (look, seed) =>
    takenOf(personOf({ person: {}, profile: true, ...look }, seed).traits, { ...PROFILE, noseOut: MEASURES.noseOut });

test('the middle head of each kind has the measures it is given, with the root of its nose close under the brow', () => {
  for (const kind of Object.keys(KINDS)) {
    const { root, ...taken } = takenOf(toProfile({}, kind), PROFILE);
    for (const [name, by] of Object.entries(taken))
      assert.ok(Math.abs(by - PROFILE[name][kind][0]) < 0.8, `${kind}: ${name} is ${by.toFixed(1)}`);
    assert.ok(
      taken.brow - root > 0.8 && taken.brow - root < 4.4,
      `${kind}: the root lies ${(taken.brow - root).toFixed(1)} behind the brow`,
    );
  }
});

test('every profile runs as a living one does, and no two are one', () => {
  for (const [kind, look] of Object.entries(KINDS)) {
    const faces = Array.from({ length: PEOPLE }, (_, seed) => profileOf(look, seed));
    for (const [seed, face] of faces.entries()) {
      const told = `${kind} ${seed}: ${JSON.stringify(face)}`;
      assert.ok(face.root < face.brow && face.root < -4, `the nose has no root: ${told}`);
      assert.ok(face.noseOut > 9 && face.noseOut < 23, `the nose is a spike: ${told}`);
      assert.ok(face.tipUp > 6 && face.tipUp < 14.5, `the tip is turned up or down: ${told}`);
      assert.ok(face.upperLip > 0 && face.lowerLip < face.upperLip, `the mouth lies behind the nose's foot: ${told}`);
      assert.ok(face.hollow < face.lowerLip && face.chin > face.hollow && face.chin > -10, `the chin flees: ${told}`);
    }
    for (const name of Object.keys(PROFILE))
      assert.ok(new Set(faces.map(face => face[name].toFixed(2))).size > PEOPLE / 2, `${kind}: ${name}`);
  }
});

test('what is said of a profile is what it has, and an unknown word is refused', () => {
  const face = profileOf({ profile: { chin: -9, tipUp: 12 } }, 3);
  assert.ok(Math.abs(face.chin + 9) < 0.5 && Math.abs(face.tipUp - 12) < 0.5, JSON.stringify(face));
  assert.throws(() => toProfile({}, 'men', { told: { chinn: 1 } }), /chinn/);
});

test('a head that asks for no profile stays as it was', () => {
  const { traits } = personOf({ person: {} }, 5);
  assert.ok(!('lipOver' in traits) && !('short' in traits));
});
