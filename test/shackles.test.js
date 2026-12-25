import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { shackles } from '../geometry/people/shackles.js';

function madeBy(options) {
  const into = new GB();
  shackles(into, options);
  return into.parts(false);
}
const count = options => madeBy(options).position.length;

test('shackles are bands on a body, each of which can be left out, in a colour of their own', () => {
  const whole = count(),
    without = ['waist', 'wrists', 'ankles', 'jaw'].map(band => whole - count({ [band]: false }));
  assert.ok(without.every(less => less > 0));
  assert.equal(
    without.reduce((sum, less) => sum + less, 0),
    whole,
    'they are made of these four and nothing else',
  );
  assert.ok(count({ detail: 2 }) < whole);
  assert.deepEqual(madeBy({ iron: 0x8a6a3a }).position, madeBy().position, 'a colour changes no shape');
  assert.throws(() => shackles(new GB(), { ankle: false }), /Did you mean "ankles"/);
});
