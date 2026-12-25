// What the page shows and what a comment says must never be taken for one another.
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

const texts = import('./script-texts.mjs');

test('a comment early in a file ends with its line', async () => {
  const { textsOf, UNKNOWN } = await texts;
  const { strings, notes } = textsOf("// the first note\nconst caption = 'shown on the page';\n// the second note\n");
  assert.deepEqual(strings, [[2, 'shown on the page']]);
  assert.deepEqual(notes, [
    [1, ' the first note'],
    [3, ' the second note'],
  ]);
});

test('an address in a string begins no comment, and a quote mark in a comment no string', async () => {
  const { textsOf, UNKNOWN } = await texts;
  const { strings, notes } = textsOf("const at = 'https://example.org/a'; // it's an address\nconst next = 'shown';");
  assert.deepEqual(strings, [
    [1, 'https://example.org/a'],
    [2, 'shown'],
  ]);
  assert.deepEqual(notes, [[1, " it's an address"]]);
});

test('a template is one text, its values unknown and searched for texts of their own', async () => {
  const { textsOf, UNKNOWN } = await texts;
  const { strings, notes } = textsOf("const a = `one // two\n${late ? 'inner' : name} three`;");
  assert.deepEqual(strings, [
    [1, `one // two\n${UNKNOWN} three`],
    [2, 'inner'],
  ]);
  assert.deepEqual(notes, []);
});

test('strings joined with + are one text', async () => {
  const { textsOf, UNKNOWN } = await texts;
  assert.deepEqual(textsOf("const a = 'one ' +\n  'two ' + n + ' three';").strings, [[1, `one two ${UNKNOWN} three`]]);
});

test('comments on lines one after another are one text, and a block loses its stars', async () => {
  const { textsOf, UNKNOWN } = await texts;
  assert.deepEqual(
    textsOf('// one\n// two\n\n/**\n * three\n */\n').notes.map(([line, text]) => [line, text.replace(/\s+/g, ' ')]),
    [
      [1, ' one two'],
      [4, ' three '],
    ],
  );
});
