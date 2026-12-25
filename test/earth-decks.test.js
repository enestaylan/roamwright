import assert from 'node:assert/strict';
import test from 'node:test';
import { fileRowDecks } from '../geometry/land/earth-decks.js';
import { rampRows } from '../geometry/land/earth-forms.js';
import { rowsTop } from '../math/land/row-height.js';
import { deckTop } from '../motion/solids/spaces.js';

const ground = (x, z) => 2 + Math.sin(x * 0.05) * 0.8 + z * 0,
  // a ramp that turns, fans out and is crowned: no rectangle fits a part of it
  ramp = () => {
    const rows = rampRows({ from: [5, -3], to: [40, 62], wide: [12, 30], level: [10, 2.5], ground, along: 28, across: 19 });
    rows.forEach(row => row.forEach((p, j) => j && j < 18 && (p[1] += 1.5 * (1 - ((j - 9) / 8) ** 2))));
    return rows;
  };

test('a body stands on heaped earth as it is drawn, with no gap between two decks', () => {
  const rows = ramp(),
    decks = [];
  assert.equal(fileRowDecks(rows, decks, { surface: 'stone' }).length, 7);
  assert.ok(decks.every(deck => deck.surface === 'stone'));
  for (let i = 0; i < 28; i++)
    for (let j = 0; j < 18; j++) {
      // the middles of the quad's two triangles, and of the edge they share
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
      for (const corners of [[a, b, c], [a, c, d], [a, c]]) {
        const [x, y, z] = [0, 1, 2].map(n => corners.reduce((sum, p) => sum + p[n], 0) / corners.length);
        assert.ok(Math.abs(deckTop(decks, x, z) - y) < 1e-6, `${i} ${j}`);
      }
    } // prettier-ignore
  assert.equal(deckTop(decks, 200, 200), -Infinity);
});

test('decks of rows go with their rows, and hide and lift as any deck does', () => {
  const rows = ramp(),
    decks = [],
    [x, y, z] = rows[14][9];
  fileRowDecks(rows, decks);
  for (const row of rows) for (const p of row) p[1] -= 3;
  assert.ok(Math.abs(deckTop(decks, x, z) - (y - 3)) < 1e-6);
  for (const deck of decks) deck.y = 0.5;
  assert.ok(Math.abs(deckTop(decks, x, z) - (y - 2.5)) < 1e-6);
  for (const deck of decks) deck.y = -Infinity;
  assert.equal(deckTop(decks, x, z), -Infinity);
  assert.equal(rowsTop(rows, x, z + 500), -Infinity);
});
