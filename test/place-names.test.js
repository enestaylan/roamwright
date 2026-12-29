// A name over a place: on one line where the sign holds it, else on two even ones, never squeezed together.
import assert from 'node:assert/strict';
import test from 'node:test';
import { nameLines } from '../rendering/marks/place-names.js';

const widthOf = text => text.length * 10;

test('a name the sign holds stands on one line, a longer one on two as even as its words allow', () => {
  assert.deepEqual(nameLines('The Old Mill', widthOf, 200), ['The Old Mill']);
  assert.deepEqual(nameLines('The House of the Weavers and the Dyers', widthOf, 200), ['The House of the', 'Weavers and the Dyers']);
});

test('one long word stays whole', () => {
  assert.deepEqual(nameLines('Unbreakableplacename', widthOf, 100), ['Unbreakableplacename']);
});
