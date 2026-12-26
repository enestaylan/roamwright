import assert from 'node:assert/strict';
import test from 'node:test';
import { assemble, definePart, jointAt } from '../geometry/builder/assemble.js';

const block = definePart('block', { size: [0.2, 0.01, 1, 'm'] }, (into, own) => {
  into.push(own.size);
  return { top: jointAt(own, own.size) };
});

test('a kind made from another’s recipe leaves a part out by a row of null', () => {
  const stack = {
      foot: { part: block },
      middle: { part: block, on: 'foot.top', size: 0.4 },
      knob: { part: block, on: 'foot.top', size: 0.1 },
    },
    into = [];
  const made = assemble(into, { ...stack, middle: null });
  assert.deepEqual(into, [0.2, 0.1]);
  assert.deepEqual(Object.keys(made), ['foot', 'knob']);
});

test('a part’s name with a plain value is a word, and with words in braces that part', () => {
  const pair = { size: { part: block }, other: { part: block, on: 'size.top' } },
    built = options => {
      const into = [];
      assemble(into, pair, options);
      return into;
    };
  assert.deepEqual(built({ size: 0.4 }), [0.4, 0.4]);
  assert.deepEqual(built({ size: { size: 0.4 } }), [0.4, 0.2]);
  assert.throws(() => built({ other: 0.4 }), /in braces/);
});
