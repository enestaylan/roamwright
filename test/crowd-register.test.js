import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addOfList, registerCrowd } from '../rendering/people/crowd-register.js';

test('whoever moves people by their numbers in a list moves those that are drawn, of whichever crowd they are', () => {
  const crowds = [],
    figures = Array.from({ length: 5 }, (_, i) => ({ ax: i, az: 0, role: 'walk', ph: i, s: 1 })),
    add = (list, told) => registerCrowd(crowds, list, { tones: [0xffffff], x: 0, z: 0, range: 50, ...told });
  addOfList(add, figures, i => i % 2 === 0, { kind: 'city' });
  addOfList(add, figures, i => i % 2 === 1, { kind: 'camp' });
  assert.equal(
    addOfList(add, figures, () => false, { kind: 'host' }),
    null,
  );
  for (const figure of figures) figure.az = 7;
  assert.deepEqual(
    crowds.map(({ list }) => list.map(({ ax, az }) => [ax, az])),
    [
      [[0, 7], [2, 7], [4, 7]],
      [[1, 7], [3, 7]],
    ], // prettier-ignore
  );
});
