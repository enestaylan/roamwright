/** Ears, horns and hooves of beasts by themselves (geometry/animals/breed-parts.js). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { beastPart } from '../geometry/animals/breed-parts.js';
import { defineKind } from '../runtime/kinds/kinds.js';

defineKind('creature', 'long-eared pony', { title: 'Long-eared pony', breed: { like: 'horse', ear: 1.8 }, high: 1.2 });

const box = position =>
  [0, 1, 2].map(axis => {
    const along = [...position].filter((_, i) => i % 3 === axis);
    return [Math.min(...along), Math.max(...along)];
  });

test('an ear, a horn and a hoof come alone, about where they were cut', () => {
  for (const [kind, part, most] of [
    ['horse', 'ear', 0.25],
    ['cow', 'horn', 0.2],
    ['goat', 'horn', 0.2],
    ['wolf', 'ear', 0.25],
  ]) {
    const { position, normal, color, aTag } = beastPart(kind, part, { detail: 0 }),
      [, [low, high]] = box(position);
    assert.equal(position.length, aTag.length * 3);
    assert.equal(normal.length, color.length);
    assert.ok(low > -0.05 && high > 0.05 && high < most, `${kind}'s ${part} stands ${low} to ${high}`);
  }
  const [across, [sole, top], along] = box(beastPart('horse', 'hoof', { detail: 0 }).position);
  assert.ok(Math.abs(top) < 1e-6 && sole < -0.08, 'cut level over the coronet, down to the ground');
  assert.ok(across[1] - across[0] < 0.2 && along[1] - along[0] < 0.3);
});

test('it is of the breed that is told, and the other side is its mirror image', () => {
  const ear = kind => box(beastPart(kind, 'ear', { detail: 0 }).position)[1][1];
  assert.ok(ear('long-eared pony') > 1.2 * ear('horse'));
  const [right, left] = [1, -1].map(side => box(beastPart('cow', 'horn', { side, detail: 0 }).position)[0]);
  assert.ok(Math.abs(right[1] + left[0]) < 1e-6 && Math.abs(right[0] + left[1]) < 1e-6);
  assert.throws(() => beastPart('horse', 'horn'), /has no horn/);
  assert.throws(() => beastPart('wolf', 'hoof'), /goes on paws/);
  assert.throws(() => beastPart('gull', 'ear'), /is a bird/);
  assert.throws(() => beastPart('cow', 'horm'), /Did you mean "horn"/);
});
