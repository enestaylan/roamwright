/** Things carried of old: each hangs or lies where it is carried, and its numbers make another. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { carriedToday } from '../geometry/people/carried-today.js';

function boxOf(name, own, low = 0) {
  const { position } = carriedToday([[name, 0x9a7d4e, own]], 0.2, low),
    least = [9, 9, 9],
    most = [-9, -9, -9];
  for (let i = 0; i < position.length; i++) {
    assert.ok(Number.isFinite(position[i]), name);
    least[i % 3] = Math.min(least[i % 3], position[i]);
    most[i % 3] = Math.max(most[i % 3], position[i]);
  }
  return { least, most, points: position.length / 3 };
}

test('a basket and a jug hang from the left hand, clear of the ground', () => {
  for (const name of ['hand basket', 'jug']) {
    const { least, most } = boxOf(name);
    assert.ok(most[0] < -0.05 && least[1] > 0.2 && most[1] < 0.9, `${name}: ${least} to ${most}`);
  }
});

test('a load lies on the back, a pedlar\u2019s small, a hay carrier\u2019s over his head', () => {
  const load = boxOf('back load'),
    pack = boxOf('back load', { wide: 0.17, high: 0.4, cords: 1 }),
    hay = boxOf('back load', { wide: 0.5, deep: 0.34, high: 1.05, cords: 2 });
  assert.ok(load.least[2] < -0.45 && load.most[2] < 0.2);
  assert.ok(pack.most[0] - pack.least[0] < 0.4 && pack.most[1] < 1.5);
  assert.ok(hay.most[1] > 1.95 && hay.most[0] > 0.45);
});

test('a load may be a sack, a cask or a skin of water as well, and a mallet is in the right hand', () => {
  const [bale, ...others] = ['bale', 'sack', 'cask', 'skin'].map(of => boxOf('back load', { of }));
  for (const { most, least } of others) assert.ok(Math.abs(most[1] - bale.most[1]) < 0.02 && most[0] < 0.36 && least[2] > -0.75);
  assert.throws(() => boxOf('back load', { of: 'piano' }), /back load: there is no "piano", only: bale, sack, cask, skin/);
  const { least, most } = boxOf('mallet');
  assert.ok(least[0] > 0.05 && most[1] < 0.95, `${least} to ${most}`);
});

test('a number nobody knows is refused', () => {
  assert.throws(() => boxOf('jug', { tall: 1 }), /jug: there is no "tall", only: wide, high, neck/);
});

test('farther off each is plainer', () => {
  for (const name of ['hand basket', 'jug', 'back load', 'mallet']) assert.ok(boxOf(name, {}, 1).points < boxOf(name).points / 2, name);
});
