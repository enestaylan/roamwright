import assert from 'node:assert/strict';
import test from 'node:test';
import { lookWith, looksOf, mergeChoices } from '../geometry/people/crowd-either.js';
import { EITHER_CHOICES } from '../geometry/people/crowd-own.js';

// A welded body of triangles, each lying by its own number along x.
function bodyOf(triangles) {
  const position = [];
  for (const at of triangles) position.push(at, 0, 0, at + 0.5, 0, 0, at, 1, 0);
  const count = triangles.length * 3;
  return {
    position: Float32Array.from(position),
    color: new Uint8Array(count * 3).fill(200),
    aPalette: new Float32Array(count).fill(2),
    index: Uint16Array.from({ length: count }, (_, i) => i),
  };
}

// What someone of these choices is seen to have, as the shader leaves out points (rendering/people/crowd-own-shader.js).
function seenBy({ position, aPalette, index }, choices) {
  const seen = [];
  for (let i = 0; i < index.length; i += 3) {
    const shown = [0, 1, 2].map(k => !choices.some((choice, g) => (aPalette[index[i + k]] >> (3 + g * EITHER_CHOICES + choice)) & 1));
    assert.ok(
      shown.every(is => is === shown[0]),
      'a triangle is seen whole or not at all',
    );
    if (shown[0]) seen.push(position[index[i] * 3]);
  }
  return seen.sort((a, b) => a - b);
}

test('looksOf: a body for the first choices and one for each other', () => {
  const look = {
    w: 1,
    either: [
      [{ hair: 'long' }, { hair: 'short' }],
      [{}, { helm: true }, { fur: 1 }],
    ],
  };
  assert.deepEqual(lookWith(look, [1, 2]), { w: 1, hair: 'short', fur: 1 });
  assert.deepEqual(
    looksOf(look).map(({ group, choice }) => [group, choice]),
    [
      [-1, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  );
  assert.throws(() => looksOf({ either: [[{}, {}, {}, {}, {}]] }), /at most/);
});

test('mergeChoices: everyone wears their own choices and nothing of the others, and what is common is kept once', () => {
  // 0 is common; 1 and 2 are the first group's two hairs; 3 is the second group's cloak, 4 its helm, and under the helm no 5
  const either = [
      [{}, {}],
      [{}, {}, {}],
    ],
    made = mergeChoices(
      [bodyOf([0, 1, 5]), bodyOf([0, 2, 5]), bodyOf([0, 1, 5, 3]), bodyOf([0, 1, 4])],
      [
        { group: -1, choice: 0 },
        { group: 0, choice: 1 },
        { group: 1, choice: 1 },
        { group: 1, choice: 2 },
      ],
      either,
    );
  assert.equal(made.index.length / 3, 6, 'each triangle once');
  assert.deepEqual(seenBy(made, [0, 0]), [0, 1, 5]);
  assert.deepEqual(seenBy(made, [1, 0]), [0, 2, 5]);
  assert.deepEqual(seenBy(made, [0, 1]), [0, 1, 3, 5]);
  assert.deepEqual(seenBy(made, [1, 1]), [0, 2, 3, 5]);
  assert.deepEqual(seenBy(made, [1, 2]), [0, 2, 4]);
  assert.ok(Array.from(made.aPalette).every(slot => (slot & 7) === 2));
});
