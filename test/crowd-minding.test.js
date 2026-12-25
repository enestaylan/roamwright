import assert from 'node:assert/strict';
import test from 'node:test';
import { peopleNear } from '../rendering/people/crowd-minding.js';

const space = { id: 'world', ground: () => 3 },
  eye = { x: 0, y: 9, z: 0 },
  actor = own => ({ active: true, group: { visible: true }, x: 1, y: 0, z: 0, ...own });

test('whoever stands near is found: figures that are shown, in this space, within the distance', () => {
  const near = actors => peopleNear({ eye, space, actors, within: 10 });
  assert.deepEqual(near([actor({ height: 2.1 })]), [{ x: 1, y: 0, z: 0, height: 2.1 }]);
  assert.equal(near([actor({ space: 'world' })])[0].height, 1.7);
  for (const own of [{ active: false }, { group: { visible: false } }, { space: 'hall' }, { x: 11 }])
    assert.deepEqual(near([actor(own)]), []);
});

test('of a crowd, each where they were last put on the ground, or where they were set', () => {
  const near = crowd => peopleNear({ eye, space, crowds: [crowd] }).map(({ x, y, z }) => [x, y, z]),
    list = [{ ax: 1, az: 2 }, { ax: 1, az: 2, gx: 5, gz: 6, gy: 7 }, {}]; // prettier-ignore
  assert.deepEqual(near({ list }), [[1, 3, 2], [5, 7, 6]]); // prettier-ignore
  assert.equal(near({ list, space }).length, 2);
  assert.equal(near({ list, space: 'hall' }).length, 0);
  assert.equal(near({}).length, 0);
});
