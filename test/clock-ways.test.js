import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D } from 'three';
import { clockValue, moveByClock } from '../motion/machines/clock-ways.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a way stays, eases, goes evenly, gains and sways', () => {
  near(clockValue(3, 99), 3);
  const keys = [
    [0, 0],
    [4, 8],
    [6, 0],
  ];
  near(clockValue(keys, 1), 8 * (3 / 16 - 2 / 64));
  near(clockValue({ keys, steady: true }, 1), 2);
  near(clockValue({ keys, steady: true }, 5), 4);
  near(clockValue({ keys, steady: true }, -3), 0);
  near(clockValue({ keys, steady: true }, 30), 0);
  near(clockValue({ from: 1, pace: 2 }, 3), 7);
  near(clockValue({ from: 1, sways: [[0.5, 4], [0.1, 2, Math.PI / 2]] }, 1), 1 + 0.5 - 0.1); // prettier-ignore
});

test('a thing is moved by what its ways name and by nothing else', () => {
  const thing = new Object3D();
  thing.position.set(1, 2, 3);
  thing.rotation.set(0.1, 0.2, 0.3);
  const ways = { y: { pace: 2 }, roll: [[0, 0], [1, 1]], size: 3 }; // prettier-ignore
  moveByClock(thing, ways, 5);
  assert.deepEqual(thing.position.toArray(), [1, 10, 3]);
  near(thing.rotation.x, 0.1);
  near(thing.rotation.z, 1);
  assert.deepEqual(thing.scale.toArray(), [3, 3, 3]);
  // wound back
  moveByClock(thing, ways, 0);
  near(thing.position.y, 0);
  near(thing.rotation.z, 0);
});
