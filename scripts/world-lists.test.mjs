import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldComments, optionTexts } from './world-lists.mjs';

test('what a field means is the comment beside it', () => {
  const source =
    "export const ROWS = Object.freeze({\n  x: 'number', // metres\n  'kind?': ['a', 'b'], // one of two\n  'bare?': 'text',\n});\n";
  assert.deepEqual(fieldComments(source, 'ROWS'), { x: 'metres', kind: 'one of two' });
});

test('what an option does is read from the function’s comment, whatever its type and its default hold', () => {
  const source = `/**
 * Makes it.
 *
 * @param {{ a: { b: number } }} options.first The first,
 *   over two lines.
 * @param {number[]} [options.second=[1, 2]] The second.
 * @param {string} [options.third='x']
 * @returns {void}
 */
export function make({ first, second, third }) {}`;
  assert.deepEqual(optionTexts(source, 'make'), { first: 'The first, over two lines.', second: 'The second.', third: '' });
});
