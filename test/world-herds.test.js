/** The beasts a world tells by rows, and that they are in its crowds before those are raised. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bringHerds } from '../rendering/world/world-herds.js';
import { standWorldPeople } from '../rendering/world/world-people.js';

test('herds and strays join the people before the crowds are raised', async () => {
  const told = [],
    crowds = {
      addCrowd: (list, how) => void told.push(['crowd', how.kind, list.length, how.beasts]),
      herdSkins: { herdLook: kind => `a look of ${kind}` },
      streetBeasts: (people, random, beasts, x, z, reach) => void told.push(['strays', people.length, beasts, x, z, reach]),
      createUpdater: () => ({ updateCrowds() {} }),
      build: () => void told.push(['raised']),
      batches: {
        orderWalker() {},
        walkerOrdered: async () => {},
        wantLook() {},
        raiseWantedLooks: async () => {},
        batches: { variants: [] },
      },
    },
    people = standWorldPeople({
      ...{ parent: new THREE.Group(), camera: null, renderer: null, spaces: null, groundAt: () => 0 },
      list: [{ x: 0, z: 0 }],
      createCrowds: () => crowds,
      bring: bringHerds({
        herds: [{ kind: 'goat', x: 30, z: -9, radius: 12, count: 10, young: 0 }],
        strays: [{ about: [1, 2], reach: 50, dog: 3 }],
        seed: 7,
      }),
    });
  await people.ready;
  assert.deepEqual(told, [
    ['crowd', 'city', 1, undefined],
    ['crowd', 'herd', 10, 'a look of goat'],
    ['strays', 1, { dog: 3 }, 1, 2, 50],
    ['raised'],
  ]);
});

test('a herd stays about its place, and is the same for the same seed', () => {
  const placesOf = seed => {
    let herd;
    bringHerds({ herds: [{ kind: 'mule', x: 40, z: 10, radius: 3, count: 4 }], seed })({
      people: [],
      crowds: { addCrowd: list => (herd = list), herdSkins: { herdLook: () => ({}) } },
    });
    return herd.map(({ ax, az }) => [ax, az]);
  };
  assert.deepEqual(placesOf(3), placesOf(3));
  assert.ok(placesOf(3).every(([x, z]) => Math.hypot(x - 40, z - 10) < 12));
});
