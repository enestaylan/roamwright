import assert from 'node:assert/strict';
import test from 'node:test';
import { formsText, readForms, risen } from './natural-forms.mjs';

const held = { 'examples/a/': { 'yard:-1,1.7,5>4,8,-2@16.4': { edge: 100, round: 4, facet: 0, kink: 20 } } },
  look = 'yard:-1,1.7,5>4,8,-2@16.4',
  now = sums => ({ 'examples/a/': { [look]: { ...held['examples/a/'][look], ...sums } } });

test('the list reads back as it was written', () => assert.deepEqual(readForms(formsText(held)), held));

test('a number may fall and not rise, but for what two looks differ by', () => {
  assert.deepEqual(risen(held, now({ edge: 40 })), []);
  assert.deepEqual(risen(held, now({ edge: 101 })), [`examples/a/ ${look}: edge 100 -> 101`]);
  assert.deepEqual(risen(held, now({ edge: 105, round: 8 }), { share: 0.06, least: 6 }), []);
  assert.equal(risen(held, now({ round: 12 }), { share: 0.06, least: 6 }).length, 1);
});

test('no place leaves the list unseen', () => {
  assert.deepEqual(risen(held, {}, { whole: true }), [`examples/a/ ${look}: left out`]);
  assert.deepEqual(risen(held, {}), []);
});
