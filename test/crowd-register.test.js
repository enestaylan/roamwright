import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerCrowd, registerCrowdPaced } from '../rendering/people/crowd-register.js';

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

test('nearby people keep the same dyes however the crowd is sliced, even when the palette runs out', async () => {
  const street = { x: 0, z: 0, range: 50, kind: 'city', tones: [0x252b31, 0x385f91, 0xdac9ae, 0xd5c4a7] };
  const person = (ax, role = 'walk') => ({ ax, az: -0.1, bx: ax + 2, bz: -0.1, role, s: 1, sp: role === 'walk' ? 1 : 0 });

  const make = () => Array.from({ length: 20 }, (_, i) => ({ ...person(i), kin: 1 + Math.floor(i / 3) }));
  const one = registerCrowd([], make(), street);
  const sliced = await registerCrowdPaced([], make(), { ...street, slice: 2 });
  const dyes = crowd => crowd.list.map(m => m.c1.getHex());
  assert.deepEqual(dyes(one), dyes(sliced));
});
