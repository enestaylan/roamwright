/** Hats of old: each lies on its head, and its numbers make another. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { carriedToday } from '../geometry/people/carried-today.js';
import { HEADWEAR_NAMES, crownOfOld } from '../geometry/people/headwear-of-old.js';
import { pressedBy } from '../geometry/people/headwear-today.js';

function reach(name, own, low = 0) {
  const { position } = carriedToday([[name, 0xffffff, own]], 0.2, low),
    out = { wide: 0, top: 0, foot: 9, points: position.length / 3 };
  for (let i = 0; i < position.length; i += 3) {
    out.wide = Math.max(out.wide, Math.hypot(position[i], position[i + 2]));
    out.top = Math.max(out.top, position[i + 1]);
    out.foot = Math.min(out.foot, position[i + 1]);
  }
  assert.ok(position.every(Number.isFinite), name);
  return out;
}

test('every one lies about the head, and is plainer farther off', () => {
  for (const name of HEADWEAR_NAMES) {
    const near = reach(name);
    assert.ok(near.top > 1.8 && near.top < 2.05, `${name}: its top at ${near.top}`);
    assert.ok(near.wide > 0.1 && near.wide < 0.25, `${name}: ${near.wide} out`);
    assert.ok(reach(name, undefined, 1).points < near.points / 3, name);
  }
  assert.ok(reach('sleeve cap').foot < 1.6);
});

test('its numbers make another, and what is not said stays', () => {
  assert.ok(reach('round hat', { brim: { out: 0.17 } }).wide > reach('round hat').wide + 0.09);
  assert.ok(reach('turban', { wound: { out: 0.1 } }).wide > reach('turban').wide + 0.025);
  assert.equal(crownOfOld('turban', { crown: { top: 1.9 } }).half[0], crownOfOld('turban').half[0]);
});

test('hair is pressed under its crown', () => {
  const at = new Float32Array([0, 1.86, 0]);
  pressedBy({ has: [['skullcap', 0]] })(at, 0);
  assert.ok(at[1] < crownOfOld('skullcap').top);
});
