/** The looks a world tells for its people are the ones its rows may name. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { dressedPeople } from '../rendering/world/dressed-people.js';
import { worldData } from '../rendering/world/world-data.js';

const looks = [{ name: 'miller', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8c4b3a }] }],
  given = look => ({ name: 'The mill', people: { list: [{ x: 1, z: 2, look }], createCrowds: dressedPeople({ looks }) } });

test('a row names a look of the crowds its world gives, and no other', () => {
  assert.equal(dressedPeople({ looks }).looks[0][0], 'miller');
  assert.doesNotThrow(() => worldData(given('miller')));
  assert.throws(() => worldData(given('sapper')), /people\[0\] has the look "sapper", which is not one of: miller/);
});
