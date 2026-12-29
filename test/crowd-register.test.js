import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerCrowd } from '../rendering/people/crowd-register.js';

test('whoever moves people by their numbers in the list a crowd was given moves those that are drawn', () => {
  const crowds = [],
    figures = Array.from({ length: 5 }, (_, i) => ({ ax: i, az: 0, role: 'walk', ph: i, s: 1 }));
  registerCrowd(crowds, figures, { tones: [0xffffff], x: 0, z: 0, range: 50, kind: 'city' });
  for (const figure of figures) figure.az = 7;
  assert.deepEqual(
    crowds[0].list.map(({ ax, az }) => [ax, az]),
    [0, 1, 2, 3, 4].map(ax => [ax, 7]),
  );
});
