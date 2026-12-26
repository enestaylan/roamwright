// The words a tool of the table is called with.
'use strict';

/** A word as a number, and a word that was left out as nothing, so that the tool's own default holds. */
const num = word => (word === undefined || word === '' ? undefined : Number(word));

/** `'3,4'` as `[3, 4]`. */
const numbers = word => word?.split(',').map(Number);

/** What follows `--<name>=` among the words, or nothing. */
const option = (words, name) => words.find(word => word.startsWith(`--${name}=`))?.slice(name.length + 3);

/** The words that are no `--option`. */
const plain = words => words.filter(word => !word.startsWith('--'));

module.exports = { num, numbers, option, plain };
