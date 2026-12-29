// What stands outside is worn: no sharp edge on a slab, no facet on a column, no corner in a round.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layColonnade } from '../geometry/premises/colonnade.js';
import { layDeck, layPorch } from '../geometry/premises/level-decks.js';
import { WORN } from '../geometry/premises/level-faces.js';
import { roundLoggia } from '../geometry/premises/round-loggia.js';

// Every corner of what is built: its place and the way it looks.
function cornersOf(made) {
  const faces = new CityFaces();
  made.build(faces);
  return Array.from({ length: faces.faces * 4 }, (_, i) => ({
    at: [...faces.position.subarray(i * 3, i * 3 + 3)],
    looks: [...faces.normal.subarray(i * 4, i * 4 + 3)].map(value => value / 127),
  }));
}

const SQUARE = [[0, 0], [0, 4], [6, 4], [6, 0]]; // prettier-ignore

test('the upper edge of a deck is worn round, and where another goes on it is flush', () => {
  const corners = cornersOf(layDeck({ outline: SQUARE, y: 1, thick: 0.3, open: [[6, 2]] })),
    top = corners.filter(({ at, looks }) => Math.abs(at[1] - 1) < 1e-5 && looks[1] > 0.99);
  assert.ok(Math.abs(Math.min(...top.map(({ at }) => at[0])) - WORN) < 1e-5, 'its top ends before its side');
  assert.ok(Math.abs(Math.max(...top.map(({ at }) => at[0])) - 6) < 1e-5, 'but not at its open edge');
  assert.ok(Math.max(...corners.map(({ at }) => at[0])) < 6 + 1e-5);
  assert.ok(
    corners.some(({ at, looks }) => Math.abs(at[1] - (1 - WORN)) < 1e-5 && looks[0] < -0.99),
    'light runs over it from its side',
  );
});

test('a deck too narrow for the curb it is told still has one', () => {
  const sliver = [[0, 0], [0.02, 0.09], [3, 0.12], [3, 0]]; // prettier-ignore
  const { solids } = layDeck({ outline: sliver, y: 1, parapet: { high: 0.9, thick: 0.2 }, open: [[3, 0.06]] });
  assert.ok(solids.length >= 3);
  for (const { points } of solids) assert.ok(points.flat().every(Number.isFinite));
});

test('round piers and columns are lit as round, whatever they are made of', () => {
  const places = [[2, 2]],
    pier = cornersOf(layPorch({ outline: SQUARE, under: 3, piers: { places, size: [0.6, 0.6], round: true } })),
    row = cornersOf(layColonnade({ line: [[1.7, 2], [8, 2]], every: 6, column: { kind: 'round', broad: 0.6 } })); // prettier-ignore
  for (const [name, corners] of Object.entries({ pier, row })) {
    const sides = corners.filter(({ at, looks }) => Math.abs(looks[1]) < 0.01 && Math.abs(Math.hypot(at[0] - 2, at[2] - 2) - 0.3) < 1e-4);
    assert.ok(sides.length >= 40, name);
    for (const { at, looks } of sides) {
      const far = Math.hypot(at[0] - 2, at[2] - 2);
      assert.ok((looks[0] * (at[0] - 2) + looks[2] * (at[2] - 2)) / far > 0.99, `${name}: it looks away from its middle`);
    }
  }
});

test('a wide loggia is round to the eye: its pieces are many, and their brims lit as one', () => {
  const { porches, decks } = roundLoggia(
    { at: [0, 0] },
    { roof: { inner: 3, outer: 17, under: 3 }, balcony: { inner: 3, outer: 16, y: 0.2 } },
  );
  for (const [piece, radius] of [[porches[0], 17], [decks[0], 16]]) {
    const { outline } = piece,
      brim = outline.filter(([x, z]) => Math.abs(Math.hypot(x, z) - radius) < 1e-6),
      middle = Math.hypot((brim[0][0] + brim[1][0]) / 2, (brim[0][1] + brim[1][1]) / 2);
    assert.ok(radius - middle < 0.013, `${radius - middle} m of a corner`);
  } // prettier-ignore
  for (const { at, looks } of cornersOf(layPorch(porches[0]))) {
    const far = Math.hypot(at[0], at[2]);
    if (Math.abs(looks[1]) > 0.01 || Math.abs(far - 17) > 1e-3) continue;
    const outward = Math.abs(looks[0] * at[0] + looks[2] * at[2]) / far;
    assert.ok(outward > 0.99 || outward < 0.05, `a brim looks straight out, a cut along the round: ${outward}`);
  }
});
